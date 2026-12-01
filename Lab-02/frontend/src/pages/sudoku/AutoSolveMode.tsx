import { useEffect, useRef, useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import DomainInspector from "../../components/DomainInspector";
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

const EMPTY_BOARD: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));

// Each backend "step" is one micro arc-consistency-revision / backtracking
// choice, not one filled cell -- a real solve commonly takes several
// thousand of them (measured: ~1,800-53,000+ depending on difficulty and
// luck). So the loop below batches several backend steps per animation
// frame instead of re-rendering after every single one; otherwise "Play"
// would take minutes and "Fast forward" would look frozen. MAX_STEPS is a
// hard safety cap, set far above any observed real solve (20,000 was too
// low -- measured hard puzzles have needed over 50,000 -- which silently
// cut solves short before they ever reached `solved`, leaving the search
// tree empty and the "solved"/"on solution path" indicators dark).
const MAX_STEPS = 1_000_000;
const PLAY_BATCH_SIZE = 12;
const PLAY_DELAY_MS = 90;
const FAST_FORWARD_BATCH_SIZE = 150;
const FAST_FORWARD_DELAY_MS = 0;
// Used only when "Animate solving" is switched off: no visual pacing is
// needed, so steps run in much bigger batches with no delay at all.
const INSTANT_BATCH_SIZE = 500;
// How many batches to run between background refreshes of the domain
// inspector's trace while a solve is in progress, so it visibly grows as
// the search happens instead of only appearing, fully formed, once solving
// finishes.
const TRACE_REFRESH_EVERY_N_BATCHES = 4;
// "Play" is capped to roughly this many milliseconds of wall-clock time:
// once exceeded, the loop transparently switches to fast-forward-style
// batching/delay for the remainder of the solve so a hard puzzle (tens of
// thousands of micro-steps) can't turn "Play" into a multi-minute wait. Easy
// puzzles finish well under this and never notice the cap.
const MAX_PLAY_ANIMATION_MS = 9000;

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
  const [trace, setTrace] = useState<Record<string, unknown>[]>([]);
  // When off, generating a puzzle solves it immediately on its own (no
  // Step/Play/Fast-forward needed); when on (default), behavior is exactly
  // as before -- the user drives the animation manually.
  const [animate, setAnimate] = useState(true);

  // `boards` is a list of 9x9 board *snapshots*, one per animation redraw,
  // so it is number[][][] -- not number[][] (a single board). Mixing those
  // up was the root cause of the broken rendering: every snapshot was
  // being treated as a single row instead of a full board.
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
  // The puzzle exactly as generated, before any solving step -- the domain
  // inspector's "state 0" baseline.
  const originalBoardRef = useRef<number[][]>(EMPTY_BOARD);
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
      setTrace(Array.isArray(data.trace) ? (data.trace as Record<string, unknown>[]) : []);
    } catch {
      setNotice("Solver finished, but the trace could not be loaded.");
    }
  };

  // Shared stepping loop used by "Play", "Fast forward", and the automatic
  // instant solve ("Animate solving" switched off) -- reads only refs, so
  // it keeps going correctly across renders, and always terminates: on
  // `solved`, on an error, on MAX_STEPS, or if the component unmounts /
  // the mode is reset mid-run. `batchSize` backend micro-steps run between
  // each board redraw/delay, since a real solve takes thousands of
  // individual arc-revision steps -- redrawing after every single one
  // would make "Play" take minutes.
  //
  // `updateUI` controls whether the visible board/status are refreshed on
  // every batch (true, for Play/Fast-forward) or only once, right at the
  // end (false, for the instant "animation off" solve) -- the solving
  // itself is identical either way, only how much of it the user watches
  // happen differs.
  const runLoop = async (delayMs: number, batchSize: number, updateUI: boolean = true) => {
    let steps = 0;
    let failed = false;
    let batchesSinceTraceRefresh = 0;
    let finalState: SudokuState | null = null;
    const loopStart = performance.now();
    // Once Play has been running for MAX_PLAY_ANIMATION_MS, silently switch
    // to fast-forward-style batching for the rest of this solve so a hard
    // puzzle can't turn "Play" into a multi-minute wait. Only applies to
    // the paced Play loop (delayMs > 0); Fast-forward/instant are already
    // running flat-out.
    let effectiveDelayMs = delayMs;
    let effectiveBatchSize = batchSize;
    let sped = false;

    while (playingRef.current && !doneRef.current && !cancelledRef.current && steps < MAX_STEPS && !failed) {
      if (!sped && delayMs > 0 && performance.now() - loopStart > MAX_PLAY_ANIMATION_MS) {
        effectiveDelayMs = FAST_FORWARD_DELAY_MS;
        effectiveBatchSize = FAST_FORWARD_BATCH_SIZE;
        sped = true;
      }
      let latest: SudokuState | null = null;
      let batchCount = 0;
      for (let i = 0; i < effectiveBatchSize && steps < MAX_STEPS; i++) {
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
        finalState = latest;
        if (updateUI) {
          // Keep `state.solved` in sync -- it used to be set once at
          // generation time and never refreshed, so the final "Solved"
          // status never actually showed up.
          setState(latest);
          pushBoard(latest.board);
        }
        setDone(!!latest.solved);
        if (latest.solved) break;
      }
      batchesSinceTraceRefresh += 1;
      if (updateUI && batchesSinceTraceRefresh >= TRACE_REFRESH_EVERY_N_BATCHES) {
        batchesSinceTraceRefresh = 0;
        // Fire-and-forget: lets the domain inspector visibly grow while the
        // solve is still running, instead of only appearing, fully formed,
        // once it finishes.
        void loadTrace();
      }
      if (!failed && effectiveDelayMs > 0) await new Promise((resolve) => setTimeout(resolve, effectiveDelayMs));
    }

    if (steps >= MAX_STEPS && !doneRef.current) {
      setNotice(`Stopped after ${MAX_STEPS.toLocaleString()} steps (safety limit) without reaching a solved board.`);
    }

    if (!updateUI && finalState) {
      // The instant ("animation off") solve withheld every intermediate
      // redraw -- reveal the final board/status now that solving is done.
      setState(finalState);
      pushBoard(finalState.board);
    }

    setPlaying(false);
    if (doneRef.current) void loadTrace();
  };

  // Generates and loads the puzzle. When "Animate solving" is on (the
  // default), it deliberately does NOT also start auto-playing: bundling
  // both in one `busy` async call used to keep Step/Play/Fast-forward
  // disabled for the entire run (busy only clears once the whole solve
  // finishes), which made those controls unreachable -- so instead the
  // user explicitly presses Play/Step/Fast-forward once the puzzle is
  // loaded. When "Animate solving" is off, the puzzle solves itself
  // immediately, with no further action needed.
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
      originalBoardRef.current = next.board; // domain inspector's state-0 baseline
      if (!animate) {
        setPlaying(true);
        void runLoop(0, INSTANT_BATCH_SIZE, false);
      }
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
      void loadTrace();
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

      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--muted)" }}>
        <input
          type="checkbox"
          checked={animate}
          onChange={(e) => setAnimate(e.target.checked)}
          disabled={busy || isPlaying}
        />
        Animate solving step by step
      </label>

      <button disabled={busy || isPlaying} onClick={generateAndStart} style={primaryButtonStyle(busy || isPlaying)}>
        Generate puzzle
      </button>

      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button
          disabled={busy || !state || isDone || !animate || isPlaying}
          onClick={handleStep}
          style={secondaryButtonStyle(busy || !state || isDone || !animate || isPlaying)}
        >
          Step
        </button>
        <button
          disabled={busy || !state || isDone || !animate}
          onClick={handlePlayPause}
          style={secondaryButtonStyle(busy || !state || isDone || !animate)}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button
          disabled={busy || !state || isDone || boards.length === 0 || !animate}
          onClick={handleFastForward}
          style={secondaryButtonStyle(busy || !state || isDone || boards.length === 0 || !animate)}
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
          Status:{" "}
          {isDone
            ? state.solved
              ? "Solved"
              : "No solution"
            : isPlaying
              ? !animate
                ? "Solving automatically…"
                : "Solving…"
              : "Not solved yet"}{" "}
          &nbsp;|&nbsp; Micro-steps run: {microSteps}
        </div>
      )}
    </>
  );

  const sidePanel = boards.length > 0 && (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, minHeight: "400px" }}>
      <h3 style={{ margin: "0 0 6px", fontSize: 16, color: "var(--blue-dark)" }}>Domain inspector</h3>
      <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>
        Each state is one guess; click a cell for its domain, peers, and
        cancellation history. Step through the arc queue that guess
        triggered, or scrub back to any earlier state.
      </p>
      <DomainInspector trace={trace} originalBoard={originalBoardRef.current} />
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
