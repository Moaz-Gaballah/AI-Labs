import { useEffect, useRef, useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import SudokuTraceTree from "../../components/SudokuTraceTree";
import SudokuModeLayout from "../../components/SudokuModeLayout";
import { primaryButtonStyle, secondaryButtonStyle, noticeBoxStyle } from "../../components/buttonStyles";
import {
  getSudokuArcTrace,
  newSudokuPuzzle,
  resetSudoku,
  stepSudoku,
  type SudokuDifficulty,
  type SudokuState,
} from "../../api";
import type { ArcTraceEvent } from "../../components/SudokuTraceTree";

const EMPTY_BOARD: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));

// Each backend "step" is one micro arc-consistency-revision / backtracking
// choice, not one filled cell -- a real solve commonly takes several
// thousand of them (measured: ~1,500-6,000 for easy/medium/hard). So the
// loop below batches several backend steps per animation frame instead of
// re-rendering after every single one; otherwise "Play" would take minutes
// and "Fast forward" would look frozen. MAX_STEPS is a hard, generous cap
// (well above any observed real solve) so the loop can still never run
// forever even if the backend never reports `solved`.
const MAX_STEPS = 20000;
const PLAY_BATCH_SIZE = 12;
const PLAY_DELAY_MS = 90;
const FAST_FORWARD_BATCH_SIZE = 150;
const FAST_FORWARD_DELAY_MS = 0;

function findChangedCell(prev: number[][], next: number[][]): { row: number; col: number } | null {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (prev[r][c] !== next[r][c]) return { row: r, col: c };
    }
  }
  return null;
}

export default function AutoSolveMode() {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>("medium");
  const [state, setState] = useState<SudokuState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [highlightCell, setHighlightCell] = useState<{ row: number; col: number } | null>(null);
  const [trace, setTrace] = useState<ArcTraceEvent[]>([]);

  // `boards` is a list of 9x9 board *snapshots*, one per solver step, so it
  // is number[][][] -- not number[][] (a single board). Mixing those up
  // was the root cause of the broken rendering: every snapshot was being
  // treated as a single row instead of a full board.
  const [boards, setBoards] = useState<number[][][]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  // Total backend micro-steps run so far (distinct from boards.length,
  // which only counts the batched animation frames that got redrawn).
  const [microSteps, setMicroSteps] = useState(0);

  // Refs mirror the state above so the animation loop always reads the
  // *current* value instead of the one captured when the loop function was
  // created -- plain closures over `isPlaying`/`isDone`/`boards` here would
  // go stale (e.g. "Play" reading the pre-click `isPlaying=false` and
  // immediately exiting), which is why stepping used to stall after the
  // very first step.
  const boardsRef = useRef<number[][][]>([]);
  const playingRef = useRef(false);
  const doneRef = useRef(false);
  const cancelledRef = useRef(false);

  useEffect(() => {
    // React StrictMode (enabled in main.tsx) mounts every component twice in
    // dev -- mount, cleanup, mount again -- specifically to catch effects
    // like this one. Without resetting the flag back to false on the
    // second mount, the cleanup from the first pass would leave
    // cancelledRef permanently true, so runLoop's while condition would
    // fail on its very first check and no step would ever run.
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const pushBoard = (board: number[][]) => {
    const prevLast = boardsRef.current[boardsRef.current.length - 1] ?? null;
    boardsRef.current = [...boardsRef.current, board];
    setBoards(boardsRef.current);
    setCurrentIndex(boardsRef.current.length - 1);
    if (prevLast) setHighlightCell(findChangedCell(prevLast, board));
  };

  const setPlaying = (value: boolean) => {
    playingRef.current = value;
    setIsPlaying(value);
  };

  const setDone = (value: boolean) => {
    doneRef.current = value;
    setIsDone(value);
  };

  const loadTrace = async () => {
    try {
      const data = await getSudokuArcTrace();
      setTrace(Array.isArray(data.trace) ? (data.trace as ArcTraceEvent[]) : []);
    } catch {
      setNotice("Solver finished, but the trace could not be loaded.");
    }
  };

  // Shared stepping loop used by both "Play" and "Fast forward" -- reads
  // only refs, so it keeps going correctly across renders, and always
  // terminates: on `solved`, on an error, on MAX_STEPS, or if the
  // component unmounts / the mode is reset mid-run. `batchSize` backend
  // micro-steps run between each board redraw/delay, since a real solve
  // takes thousands of individual arc-revision steps -- redrawing after
  // every single one would make "Play" take minutes.
  const runLoop = async (delayMs: number, batchSize: number) => {
    let steps = 0;
    let failed = false;
    while (playingRef.current && !doneRef.current && !cancelledRef.current && steps < MAX_STEPS && !failed) {
      let latest: SudokuState | null = null;
      let batchCount = 0;
      for (let i = 0; i < batchSize && steps < MAX_STEPS; i++) {
        try {
          latest = await stepSudoku();
          steps += 1;
          batchCount += 1;
        } catch (e) {
          setNotice(e instanceof Error ? e.message : "Request failed.");
          failed = true;
          break;
        }
        if (latest.solved) break;
      }
      if (batchCount > 0) setMicroSteps((n) => n + batchCount);
      if (latest) {
        // Keep `state.solved` in sync -- it used to be set once at
        // generation time and never refreshed, so the final "Solved"
        // status never actually showed up.
        setState(latest);
        pushBoard(latest.board);
        setDone(!!latest.solved);
        if (latest.solved) break;
      }
      if (!failed && delayMs > 0) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    if (steps >= MAX_STEPS && !doneRef.current) {
      setNotice(`Stopped after ${MAX_STEPS} steps (safety limit) without reaching a solved board.`);
    }
    setPlaying(false);
    if (doneRef.current) void loadTrace();
  };

  // Only generates and loads the puzzle -- it deliberately does NOT also
  // start auto-playing the solve. Doing both in one `busy` async call used
  // to keep Step/Play/Fast-forward disabled for the entire run (busy only
  // clears once the whole solve finishes), which made those controls
  // unreachable. Now the user explicitly presses Play/Step/Fast-forward
  // once the puzzle is loaded.
  const generateAndStart = async () => {
    setBusy(true);
    setNotice(null);
    setHighlightCell(null);
    setTrace([]);
    boardsRef.current = [];
    setBoards([]);
    setCurrentIndex(0);
    setDone(false);
    setPlaying(false);
    setMicroSteps(0);
    try {
      const next = await newSudokuPuzzle(difficulty);
      setState(next);
      pushBoard(next.board); // show the generated puzzle before any steps
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setBusy(true);
    setNotice(null);
    setPlaying(false);
    try {
      await resetSudoku();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setState(null);
      boardsRef.current = [];
      setBoards([]);
      setCurrentIndex(0);
      setDone(false);
      setHighlightCell(null);
      setTrace([]);
      setMicroSteps(0);
      setBusy(false);
    }
  };

  const handleStep = async () => {
    if (!state || doneRef.current) return;
    setNotice(null);
    try {
      const next = await stepSudoku();
      setState(next); // keep `state.solved` in sync for the status line
      pushBoard(next.board);
      setDone(!!next.solved);
      setMicroSteps((n) => n + 1);
      if (next.solved) void loadTrace();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    }
  };

  const handlePlayPause = () => {
    if (doneRef.current) return;
    if (playingRef.current) {
      setPlaying(false);
    } else {
      setPlaying(true);
      void runLoop(PLAY_DELAY_MS, PLAY_BATCH_SIZE);
    }
  };

  const handleFastForward = async () => {
    setPlaying(true);
    await runLoop(FAST_FORWARD_DELAY_MS, FAST_FORWARD_BATCH_SIZE);
  };

  // Display the puzzle board before any steps, then the animated board.
  const displayBoard = boards.length > 0 ? boards[currentIndex] : state?.board ?? EMPTY_BOARD;

  const controls = (
    <>
      <p style={{ color: "var(--muted)", marginTop: 0, fontSize: 15 }}>
        The agent generates its own solvable puzzle, then solves it step by
        step with arc consistency and backtracking.
      </p>

      <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 15 }}>
        Difficulty
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as SudokuDifficulty)}
          disabled={busy || isPlaying}
          style={{ padding: "8px 10px", fontSize: 15, borderRadius: 6, border: "1px solid var(--border)" }}
        >
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </select>
      </label>

      <button disabled={busy || isPlaying} onClick={generateAndStart} style={primaryButtonStyle(busy || isPlaying)}>
        Generate puzzle
      </button>

      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button
          disabled={busy || !state || isDone}
          onClick={handleStep}
          style={secondaryButtonStyle(busy || !state || isDone)}
        >
          Step
        </button>
        <button
          disabled={busy || !state || isDone}
          onClick={handlePlayPause}
          style={secondaryButtonStyle(busy || !state || isDone)}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button
          disabled={busy || !state || isDone || boards.length === 0}
          onClick={handleFastForward}
          style={secondaryButtonStyle(busy || !state || isDone || boards.length === 0)}
        >
          Fast forward
        </button>
      </div>

      <button disabled={busy} onClick={handleReset} style={secondaryButtonStyle(busy)}>
        Reset
      </button>

      {notice && <div style={noticeBoxStyle}>{notice}</div>}

      {state && (
        <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 10 }}>
          Status: {isDone ? (state.solved ? "Solved" : "No solution") : isPlaying ? "Solving…" : "Not solved yet"}{" "}
          &nbsp;|&nbsp; Micro-steps run: {microSteps}
        </div>
      )}
    </>
  );

  const sidePanel = boards.length > 0 && (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: "400px" }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 16, color: "var(--blue-dark)" }}>Search tree</h3>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
        Arc-consistency + backtracking search tree. Circular nodes are branch
        decisions; the highlighted path is the solution.
      </p>
      <SudokuTraceTree boards={boards} trace={trace} />
    </div>
  );

  return (
    <SudokuModeLayout
      controls={controls}
      board={<SudokuBoard board={displayBoard} editable={false} highlight={highlightCell} />}
      sidePanel={state ? sidePanel : null}
    />
  );
}
