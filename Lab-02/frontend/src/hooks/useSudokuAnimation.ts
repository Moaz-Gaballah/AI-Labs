import { useCallback, useEffect, useRef, useState } from "react";
import { getSudokuArcTrace, stepSudoku, type SudokuState, type SudokuTraceStep } from "../api";

/**
 * Hook that drives the step-by-step Sudoku solver animation by polling
 * the backend's /api/sudoku/step endpoint.
 *
 * Each call to /api/sudoku/step advances the solver by one micro-step
 * (one arc revision or one branch choice) and returns the board snapshot
 * plus a short message describing the action. We collect every board
 * snapshot so the animation can replay it, and after solving finishes we
 * fetch /api/sudoku/arc-trace to reconstruct the full search tree
 * client-side (option B: backend keeps the flat trace, frontend builds
 * the tree).
 *
 * The caller must have already loaded a puzzle via /api/sudoku/new or
 * /api/sudoku/manual before calling start().
 */
export interface UseSudokuAnimationReturn {
  // Current animation state
  steps: SudokuTraceStep[];
  currentStepIndex: number;
  currentBoard: number[][];
  isPlaying: boolean;
  isDone: boolean;
  isSolved: boolean;
  stepCount: number;

  // Controls
  start: () => void;
  pause: () => void;
  toggle: () => void;
  stepForward: () => Promise<void>;
  stepBackward: () => void;
  fastForward: () => Promise<void>;
  setSpeed: (ms: number) => void;
  reset: () => void;

  // Trace / tree
  trace: { action: string; [key: string]: unknown }[];
  loadTrace: () => Promise<void>;
}

export function useSudokuAnimation(): UseSudokuAnimationReturn {
  const [steps, setSteps] = useState<SudokuTraceStep[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [isSolved, setIsSolved] = useState(false);
  const [trace, setTrace] = useState<{ action: string; [key: string]: unknown }[]>([]);
  const [speedMs, setSpeedStateMs] = useState(120);

  const timeoutRef = useRef<number | null>(null);
  const lastStepTime = useRef<number>(0);

  const currentBoard = steps[currentStepIndex]?.board ?? [];

  const clearTimer = () => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const pause = useCallback(() => {
    setIsPlaying(false);
    clearTimer();
  }, [clearTimer]);

  const setSpeed = useCallback((ms: number) => {
    setSpeedStateMs(ms);
  }, []);

  const reset = useCallback(() => {
    pause();
    setSteps([]);
    setCurrentStepIndex(0);
    setIsDone(false);
    setIsSolved(false);
    setTrace([]);
  }, [pause]);

  const stepForward = useCallback(async () => {
    try {
      const next = await stepSudoku();
      const board = next.board as number[][];
      const event: { action: string; [key: string]: unknown } = {
        action: next.message ? `step:${next.message}` : "step",
        ...(next.step_count !== undefined ? { step_count: next.step_count } : {}),
      };

      const stepEntry: SudokuTraceStep = { board, event };

      setSteps((prev) => [...prev, stepEntry]);
      setCurrentStepIndex((prev) => prev + 1);
      setIsDone(!!next.solved);
      setIsSolved(!!next.solved);
    } catch (e) {
      console.error("stepSudoku failed:", e);
      pause();
    }
  }, [pause]);

  const stepBackward = useCallback(() => {
    setCurrentStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const fastForward = useCallback(async () => {
    setIsPlaying(true);
    while (!isDone) {
      await stepForward();
      if (isDone) break;
      // Small yield between steps so the UI stays responsive
      await new Promise((r) => setTimeout(r, 20));
    }
    setIsPlaying(false);
  }, [isDone, stepForward]);

  const start = useCallback(() => {
    setIsPlaying(true);
    clearTimer();
  }, [clearTimer]);

  const toggle = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  const playNext = async () => {
    if (!isPlaying || isDone) return;
    await stepForward();
    if (!isDone && isPlaying) {
      timeoutRef.current = window.setTimeout(playNext, speedMs);
    } else {
      setIsPlaying(false);
    }
  };

  // Re-enter the loop whenever playing state changes while not done.
  useEffect(() => {
    if (isPlaying && !isDone && timeoutRef.current === null) {
      void playNext();
    }
    return () => clearTimer();
  }, [isPlaying, isDone]);

  // Cleanup on unmount
  useEffect(() => {
    return () => clearTimer();
  }, [clearTimer]);

  const loadTrace = useCallback(async () => {
    try {
      const data = await getSudokuArcTrace();
      setTrace(Array.isArray(data.trace) ? data.trace : []);
    } catch (e) {
      console.error("getSudokuArcTrace failed:", e);
    }
  }, []);

  return {
    steps,
    currentStepIndex,
    currentBoard,
    isPlaying,
    isDone,
    isSolved,
    stepCount: steps.length,
    start,
    pause,
    toggle,
    stepForward,
    stepBackward,
    fastForward,
    setSpeed,
    reset,
    trace,
    loadTrace,
  };
}
