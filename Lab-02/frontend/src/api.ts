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
