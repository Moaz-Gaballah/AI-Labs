/**
 * Mirrors backend/schemas.py by hand. If you change schemas.py, update
 * this file to match — there's no codegen step in this project.
 *
 * The enum VALUES below must match the backend's AlgorithmType/HeuristicType
 * string values exactly (Pydantic enum validation is case-sensitive) — they
 * used to be lowercase here while the backend used uppercase, which made
 * every request fail with a 422 before it ever reached the solver.
 */

export enum Algorithm {
  BFS = 'BFS',
  DFS = 'DFS',
  IDS = 'IDS',
  ASTAR = 'ASTAR',
}

export enum Heuristic {
  MANHATTAN = 'MANHATTAN',
  EUCLIDEAN = 'EUCLIDEAN',
}

/** Full algorithm names for display — buttons/labels use these, not the enum codes. */
export const ALGORITHM_LABELS: Record<Algorithm, string> = {
  [Algorithm.BFS]: 'Breadth-First Search',
  [Algorithm.DFS]: 'Depth-First Search',
  [Algorithm.IDS]: 'Iterative Deepening Search',
  [Algorithm.ASTAR]: 'A* Search',
};

export const HEURISTIC_LABELS: Record<Heuristic, string> = {
  [Heuristic.MANHATTAN]: 'Manhattan distance',
  [Heuristic.EUCLIDEAN]: 'Euclidean distance',
};

export interface SolveRequest {
  board: number[][]; // 3x3 nested array (rows) — the backend's board field is List[List[int]], not flat
  algorithm: Algorithm;
  heuristic?: Heuristic; // required when algorithm === ASTAR
}

export interface Stats {
  nodes_expanded: number;
  time_ms: number;
  path_length: number;
}

/** moves[0] is the initial board, moves[moves.length - 1] is the goal board — each a 3x3 grid of rows. */
export interface SolveResponse {
  moves: number[][][];
  stats: Stats;
}

/** Flattens a 3x3 board (rows) into the flat 9-length form the board editor uses. */
export function flattenBoard(board: number[] | number[][]): number[] {
  return (board as (number | number[])[]).flat() as number[];
}

/** Nests a flat 9-length board into the 3x3 row form the backend expects. */
export function nestBoard(flat: number[]): number[][] {
  return [flat.slice(0, 3), flat.slice(3, 6), flat.slice(6, 9)];
}

/**
 * The two goal layouts this board is treated as "solved" in, flat/length-9.
 *
 * backend/puzzle_solver.py's actual _GOAL is [[0,1,2],[3,4,5],[6,7,8]] —
 * blank in the FIRST cell, not the last. A board with the blank in the
 * last cell ([1..8, 0]) is what most people picture as "solved" and is
 * what this lab's board starts on, but it is NOT the state the backend's
 * solver treats as solved — only GOAL_BLANK_FIRST is. Both are checked
 * here so the "already solved" short-circuit recognizes either, but keep
 * this mismatch in mind if the board ever looks solved yet still runs a
 * search: visually-done and solver-done aren't always the same goal.
 */
export const GOAL_BLANK_FIRST = [0, 1, 2, 3, 4, 5, 6, 7, 8];
export const GOAL_BLANK_LAST = [1, 2, 3, 4, 5, 6, 7, 8, 0];

/** True when the flat board exactly matches either recognized goal layout. */
export function isSolved(board: number[]): boolean {
  const matches = (goal: number[]) => goal.every((v, i) => board[i] === v);
  return matches(GOAL_BLANK_FIRST) || matches(GOAL_BLANK_LAST);
}
