import { useEffect, useRef, useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import SudokuAnimatedBoard from "../../components/SudokuAnimatedBoard";
import DomainInspector from "../../components/DomainInspector";
import SudokuModeLayout from "../../components/SudokuModeLayout";
import BoardJsonImport from "../../components/BoardJsonImport";
import { primaryButtonStyle, secondaryButtonStyle, noticeBoxStyle } from "../../components/buttonStyles";
import {
  getSudokuArcTrace,
  loadManualSudokuBoard,
  resetSudoku,
  stepSudoku,
  solveSudoku,
  type SudokuState,
} from "../../api";

function emptyBoard(): number[][] {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

// Same batching/caps as Mode 1's animation -- see AutoSolveMode.tsx: a real
// solve commonly takes thousands of micro arc-revision steps, so the loop
// batches several backend steps per redraw instead of one-at-a-time.
// MAX_STEPS is a safety cap set far above any observed real solve
// (measured hard puzzles have needed over 50,000 steps -- 20,000 was too
// low and silently cut solves short before `solved` ever fired, leaving
// the search tree empty and its indicators dark).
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
// See AutoSolveMode.tsx: once "Play" has run this long, the loop silently
// switches to fast-forward-style batching for the rest of the solve.
const MAX_PLAY_ANIMATION_MS = 9000;

function findChangedCell(prev: number[][], next: number[][]): { row: number; col: number } | null {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (prev[r][c] !== next[r][c]) return { row: r, col: c };
    }
  }
  return null;
}

export default function ManualInputMode() {
  const [board, setBoard] = useState<number[][]>(emptyBoard());
  const [state, setState] = useState<SudokuState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [highlightCell, setHighlightCell] = useState<{ row: number; col: number } | null>(null);
  const [trace, setTrace] = useState<Record<string, unknown>[]>([]);
  // When off, submitting a puzzle solves it immediately on its own (no
  // Step/Play/Fast-forward needed); when on (default), behavior is exactly
  // as before -- the user drives the animation manually.
  const [animate, setAnimate] = useState(true);

  // `boards` is a list of 9x9 board *snapshots* (number[][][]), one per
  // animation redraw -- not a single board (number[][]).
  const [boards, setBoards] = useState<number[][][]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [microSteps, setMicroSteps] = useState(0);

  // See AutoSolveMode.tsx for why the loop reads refs instead of state:
  // plain closures over isPlaying/isDone/boards would go stale (the "Play"
  // button used to read the pre-click isPlaying=false and bail instantly).
  const boardsRef = useRef<number[][][]>([]);
  // The board exactly as the user submitted it -- the domain inspector's
  // "state 0" baseline.
  const originalBoardRef = useRef<number[][]>(emptyBoard());
  const playingRef = useRef(false);
  const doneRef = useRef(false);
  const cancelledRef = useRef(false);

  useEffect(() => {
    // See AutoSolveMode.tsx: StrictMode's dev-only double mount means the
    // cleanup below would otherwise leave this permanently true after the
    // first mount/cleanup pass, silently killing the step loop before it
    // ever calls the backend.
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const pushBoard = (nextBoard: number[][]) => {
    const prevLast = boardsRef.current[boardsRef.current.length - 1] ?? null;
    boardsRef.current = [...boardsRef.current, nextBoard];
    setBoards(boardsRef.current);
    setCurrentIndex(boardsRef.current.length - 1);
    if (prevLast) setHighlightCell(findChangedCell(prevLast, nextBoard));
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

  // See AutoSolveMode.tsx for the full rationale. `updateUI` controls
  // whether the visible board/status are refreshed on every batch (true,
  // for Play/Fast-forward) or only once, right at the end (false, for the
  // instant "animation off" solve) -- the solving itself is identical
  // either way, only how much of it the user watches happen differs.
  const runLoop = async (delayMs: number, batchSize: number, updateUI: boolean = true) => {
    let steps = 0;
    let failed = false;
    let batchesSinceTraceRefresh = 0;
    let finalState: SudokuState | null = null;
    const loopStart = performance.now();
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
          setState(latest); // keep `state.solved` in sync for the status line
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

  // Which board to show: the user's own input while editing, the animated
  // board once a solve has started.
  const editing = !state && !isPlaying && !isDone && boards.length === 0;
  const displayBoard = editing ? board : boards.length > 0 ? boards[currentIndex] : board;

  const resetAnimationState = () => {
    setHighlightCell(null);
    setTrace([]);
    boardsRef.current = [];
    setBoards([]);
    setCurrentIndex(0);
    setPlaying(false);
    setDone(false);
    setMicroSteps(0);
  };

  const handleCellChange = (row: number, col: number, value: number) => {
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = value;
      return next;
    });
    resetAnimationState();
    setState(null);
  };

  const handleImport = (loaded: number[][]) => {
    setBoard(loaded);
    setState(null);
    setNotice(null);
    resetAnimationState();
  };

  // Loads/validates the board. When "Animate solving" is on (the
  // default), it deliberately does NOT also auto-start the solve. See
  // AutoSolveMode.tsx: keeping `busy` true for the whole animated run
  // disables Step/Play/Fast-forward for its entire duration, making them
  // unreachable -- so instead the user presses Play/Step/Fast-forward
  // themselves once the board is loaded. When "Animate solving" is off,
  // the board solves itself immediately, with no further action needed.
  const submitAndSolve = async () => {
    setBusy(true);
    setNotice(null);
    resetAnimationState();
    try {
      const loaded = await loadManualSudokuBoard(board);
      setState(loaded);
      pushBoard(board); // show the input board before any steps
      originalBoardRef.current = board; // domain inspector's state-0 baseline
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

  const handleStep = async () => {
    if (doneRef.current) return;
    setNotice(null);
    try {
      const next = await solveSudoku();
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
    if (doneRef.current || boardsRef.current.length === 0) return;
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

  const handleClear = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await resetSudoku();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setState(null);
      setBoard(emptyBoard());
      resetAnimationState();
      setBusy(false);
    }
  };

  const controls = (
    <>
      <p style={{ color: "var(--muted)", marginTop: 0, fontSize: 15 }}>
        Type in your own puzzle (leave a cell blank for empty), or load one
        from a JSON file, then watch the agent solve it step by step.
      </p>

      <BoardJsonImport onLoad={handleImport} onError={setNotice} disabled={busy || isPlaying || isDone} />

      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--muted)" }}>
        <input
          type="checkbox"
          checked={animate}
          onChange={(e) => setAnimate(e.target.checked)}
          disabled={busy || isPlaying}
        />
        Animate solving step by step
      </label>

      <button disabled={busy || isPlaying} onClick={submitAndSolve} style={primaryButtonStyle(busy || isPlaying)}>
        Submit puzzle
      </button>
      <button disabled={busy} onClick={handleClear} style={secondaryButtonStyle(busy)}>
        Clear board
      </button>

      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        <button
          disabled={busy || isDone || boards.length === 0 || !animate || isPlaying}
          onClick={handleStep}
          style={secondaryButtonStyle(busy || isDone || boards.length === 0 || !animate || isPlaying)}
        >
          Step
        </button>
        <button
          disabled={busy || isDone || boards.length === 0 || !animate}
          onClick={handlePlayPause}
          style={secondaryButtonStyle(busy || isDone || boards.length === 0 || !animate)}
        >
          {isPlaying ? "Pause" : "Play"}
        </button>
        <button
          disabled={busy || isDone || boards.length === 0 || !animate}
          onClick={handleFastForward}
          style={secondaryButtonStyle(busy || isDone || boards.length === 0 || !animate)}
        >
          Fast forward
        </button>
      </div>

      {notice && <div style={noticeBoxStyle}>{notice}</div>}

      {boards.length > 0 && (
        <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 10 }}>
          Status:{" "}
          {isDone
            ? state?.solved
              ? "Solved"
              : "No solution"
            : isPlaying
              ? !animate
                ? "Solving automatically…"
                : "Solving…"
              : "Loaded"}{" "}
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
      board={
        editing ? (
          <SudokuBoard board={board} editable onCellChange={handleCellChange} />
        ) : (
          <SudokuAnimatedBoard board={displayBoard} highlightCell={highlightCell} solved={!!(isDone && state?.solved)} />
        )
      }
      sidePanel={sidePanel}
    />
  );
}
