// Thin, fully decoupled API client: the frontend only ever talks to the
// backend through these plain fetch calls + the JSON shape returned by it.
// Point VITE_API_BASE at wherever the FastAPI server is running.

export const API_BASE: string =
  (import.meta.env.VITE_API_BASE as string | undefined) ?? "http://localhost:8000";

export interface TreeNode {
  id: number;
  parent: number | null;
  children: number[];
  action: number | null;
  depth: number;
  role: "MAX" | "MIN";
  score: number | null;
  best_child: number | null;
  cutoff_triggered: boolean;
  heuristic_score: number | null;
  board: number[][] | null;
}

// Backend sends the tree as a JSON object keyed by node id (stringified).
export type TreeMap = Record<string, TreeNode>;

export interface GameState {
  board: number[][]; // 6 rows x 7 cols, row 0 = top, 0 empty / 1 / 2
  turn: number;
  is_computer_turn: boolean;
  computer_turn: number;
  max_depth: number;

  terminal: boolean;
  winner: number | null; // 0, 1, -1 (tie) or null
  fours_p1: number;
  fours_p2: number;

  last_human_move: number | null;
  last_computer_move: number | null;

  search_count: number;

  tree: TreeMap | null;
  favored_path: number[] | null;
  column_scores: Record<string, number> | null;
}

export interface TreeStep {
  step: number;
  total: number;
  tree: TreeMap;
  favored_path: number[];
  column_scores: Record<string, number>;
  computer_move: number;
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }

  return res.json() as Promise<T>;
}

export function startNewGame(maxDepth: number, computerTurn: 0 | 1): Promise<GameState> {
  return request<GameState>("/api/game/new", {
    method: "POST",
    body: JSON.stringify({ max_depth: maxDepth, computer_turn: computerTurn }),
  });
}

// Applies the human's move only -- the computer's reply is a separate call
// (playComputerMove) so the UI can show each turn landing as its own step.
export function playHumanMove(col: number): Promise<GameState> {
  return request<GameState>("/api/game/move", {
    method: "POST",
    body: JSON.stringify({ col }),
  });
}

export function playComputerMove(): Promise<GameState> {
  return request<GameState>("/api/game/computer-move", { method: "POST" });
}

export function getState(): Promise<GameState> {
  return request<GameState>("/api/game/state");
}

export function getTreeStep(step: number): Promise<TreeStep> {
  return request<TreeStep>(`/api/game/tree/${step}`);
}

// ---------------------------------------------------------------------
// Sudoku (Lab 2, Part B) -- same thin fetch-client pattern as above. The
// backend's generation/solving logic isn't implemented yet (see
// backend/sudoko/), so these calls may come back as a 501; the caller is
// expected to show `message` from the thrown error rather than treat it
// as a crash.
// ---------------------------------------------------------------------

export type SudokuMode = "auto" | "manual";
export type SudokuDifficulty = "easy" | "medium" | "hard";

export interface SudokuState {
  mode: SudokuMode | null;
  board: number[][]; // 9x9, 0 = empty
  solved: boolean;
  step_count: number;
  implemented: boolean;
  message: string | null;
}

export interface ArcTrace {
  trace: Record<string, unknown>[];
}

export function newSudokuPuzzle(difficulty: SudokuDifficulty): Promise<SudokuState> {
  return request<SudokuState>("/api/sudoku/new", {
    method: "POST",
    body: JSON.stringify({ mode: "auto", difficulty }),
  });
}

export function loadManualSudokuBoard(board: number[][]): Promise<SudokuState> {
  return request<SudokuState>("/api/sudoku/manual", {
    method: "POST",
    body: JSON.stringify({ board }),
  });
}

export function solveSudoku(): Promise<SudokuState> {
  return request<SudokuState>("/api/sudoku/solve", { method: "POST" });
}

export function stepSudoku(): Promise<SudokuState> {
  return request<SudokuState>("/api/sudoku/step", { method: "POST" });
}

export function getSudokuArcTrace(): Promise<ArcTrace> {
  return request<ArcTrace>("/api/sudoku/arc-trace");
}

// Mode 2 ("solve it yourself, with hints"): send the board exactly as the
// user currently has it and get back a single suggested move, without the
// rest of the board being touched.
export interface SudokuHint {
  implemented: boolean;
  message: string | null;
  row: number | null;
  col: number | null;
  value: number | null;
  explanation: string | null;
}

export function getSudokuHint(board: number[][]): Promise<SudokuHint> {
  return request<SudokuHint>("/api/sudoku/hint", {
    method: "POST",
    body: JSON.stringify({ board }),
  });
}

export function getSudokuState(): Promise<SudokuState> {
  return request<SudokuState>("/api/sudoku/state");
}

export function resetSudoku(): Promise<SudokuState> {
  return request<SudokuState>("/api/sudoku/reset", { method: "POST" });
}

// ---------------------------------------------------------------------
// Sudoku trace / search tree (built client-side from the flat arc
// consistency trace emitted by the backend's /api/sudoku/step endpoint).
// ---------------------------------------------------------------------

export interface SudokuTraceNode {
  id: number;
  parent: number | null;
  children: number[];
  cell: [number, number] | null;   // [row, col] branched on, null for root
  value: number | null;            // value tried at this branch, null for root
  board: number[][];               // board snapshot at this node
  outcome: "solved" | "contradiction" | "backtracked" | null;
  remainingCandidates: number[];   // candidates left after this branch (if any)
}

export interface SudokuTraceTree {
  nodes: SudokuTraceNode[];
  rootId: number | null;
  solvedNodeId: number | null;
  favoredPath: number[];   // node ids from root to the solved node
}

export interface SudokuTraceStep {
  board: number[][];
  event: { action: string; [key: string]: unknown };
}
