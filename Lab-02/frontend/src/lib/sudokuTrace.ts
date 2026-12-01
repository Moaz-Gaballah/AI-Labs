// Pure logic that turns the flat backend trace (arc-consistency revisions +
// backtracking search events, from GET /api/sudoku/arc-trace) into a
// sequence of "states" for the domain-inspector UI. No React here on
// purpose -- this is just data transformation, reused by the
// DomainInspector component and easy to reason about on its own.
//
// Event vocabulary this consumes (see backend/sudoko/solver.py `step()` /
// `_rollback_step_branch()` -- this is the ONLY code path the frontend's
// animation ever drives, since Play/Step/Fast-forward/instant-solve all
// call POST /api/sudoku/step repeatedly, never the bulk recursive solve):
//   - "revise": one AC-3 arc check. May narrow a domain, possibly to a
//     single remaining candidate (a "forced" assignment).
//   - "contradiction": a domain was revised down to nothing -- this is the
//     reason the *current* state is about to be rejected.
//   - "branch": a new guess (cell, value) was made -- go one level deeper.
//   - "backtrack_branch": the previous guess at this SAME depth failed; try
//     the next candidate value for the same cell (a sibling state).
//   - "backtrack_exhausted": every candidate for this depth is used up --
//     pop back up to the parent depth.
//   - "solved" / "unsolvable": terminal events.

export interface ReviseEvent {
  step: number;
  action: "revise";
  arc: [[number, number], [number, number]];
  revised: boolean;
  removed: number[];
  remaining_domain: number[];
}

export interface ContradictionEvent {
  step: number;
  action: "contradiction";
  cell: [number, number];
  arc: [[number, number], [number, number]];
}

export type ArcEvent = ReviseEvent | ContradictionEvent;

export interface ForcedAssignment {
  cell: [number, number];
  value: number;
  // Index into the owning state's `arcs` array of the revise event that
  // forced this cell down to one candidate -- lets the UI reveal forced
  // cells progressively as the user steps through this state's arcs.
  atArcIndex: number;
}

export type StateOutcome = "open" | "solved" | "rejected" | "unsolvable";

export interface SolverState {
  id: number;
  parentId: number | null;
  kind: "initial" | "branch";
  cell: [number, number] | null; // the cell guessed to create this state, null for the root
  value: number | null; // the value guessed, null for the root
  board: number[][]; // full 9x9 snapshot at the moment this state's own assignment landed (before ITS OWN arc propagation ran)
  arcs: ArcEvent[]; // this state's own AC-3 propagation, in the exact order it actually ran
  forced: ForcedAssignment[]; // cells revealed as singletons purely by this state's own propagation
  outcome: StateOutcome;
  rejection: { cell: [number, number]; arc: [[number, number], [number, number]] } | null;
  onSolutionPath: boolean; // true once a "solved" event confirms this state was on the winning path
}

export type CellKind = "given" | "guess" | "guess-current" | "forced" | "forced-current" | "empty";

function fullDomainGrid(board: number[][]): number[][][] {
  return board.map((row) => row.map((v) => (v === 0 ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [v])));
}

function makeRoot(originalBoard: number[][]): SolverState {
  return {
    id: 0,
    parentId: null,
    kind: "initial",
    cell: null,
    value: null,
    board: originalBoard,
    arcs: [],
    forced: [],
    outcome: "open",
    rejection: null,
    onSolutionPath: false,
  };
}

function recordForced(state: SolverState, arc: [[number, number], [number, number]], revised: boolean, remaining: number[]) {
  if (!revised || remaining.length !== 1) return;
  const [r, c] = arc[0];
  if (state.cell && state.cell[0] === r && state.cell[1] === c) return; // this state's own guess cell, not a "forced" one
  if (state.forced.some((f) => f.cell[0] === r && f.cell[1] === c)) return;
  state.forced.push({ cell: [r, c], value: remaining[0], atArcIndex: state.arcs.length - 1 });
}

/** Builds the full state tree from the raw trace, walking it exactly once. */
export function buildSolverStates(trace: Record<string, unknown>[], originalBoard: number[][]): SolverState[] {
  const root = makeRoot(originalBoard);
  const states: SolverState[] = [root];
  const stack: SolverState[] = [root];

  const top = () => stack[stack.length - 1];

  const pushBranchState = (raw: Record<string, unknown>) => {
    const parent = top();
    const cell = raw.cell as [number, number];
    const value = raw.value as number;
    const board = (raw.board as number[][] | undefined) ?? parent.board;
    const next: SolverState = {
      id: states.length,
      parentId: parent.id,
      kind: "branch",
      cell,
      value,
      board,
      arcs: [],
      forced: [],
      outcome: "open",
      rejection: null,
      onSolutionPath: false,
    };
    states.push(next);
    stack.push(next);
  };

  for (const raw of trace) {
    const action = raw.action as string;

    if (action === "revise") {
      const arc = raw.arc as [[number, number], [number, number]];
      const removed = (raw.removed as number[]) ?? [];
      const remaining = (raw.remaining_domain as number[]) ?? [];
      const revised = !!raw.revised;
      const t = top();
      t.arcs.push({ step: raw.step as number, action: "revise", arc, revised, removed, remaining_domain: remaining });
      recordForced(t, arc, revised, remaining);
      continue;
    }

    if (action === "contradiction") {
      const cell = raw.cell as [number, number];
      const arc = raw.arc as [[number, number], [number, number]];
      const t = top();
      t.arcs.push({ step: raw.step as number, action: "contradiction", cell, arc });
      t.rejection = { cell, arc };
      continue;
    }

    if (action === "branch") {
      pushBranchState(raw);
      continue;
    }

    if (action === "backtrack_branch") {
      const closing = stack.pop();
      if (closing && closing.outcome === "open") closing.outcome = "rejected";
      pushBranchState(raw);
      continue;
    }

    if (action === "backtrack_exhausted") {
      const closing = stack.pop();
      if (closing && closing.outcome === "open") closing.outcome = "rejected";
      if (stack.length === 0) stack.push(root); // defensive; shouldn't happen before "unsolvable"
      continue;
    }

    if (action === "solved") {
      const t = top();
      const board = (raw.board as number[][] | undefined) ?? t.board;
      t.outcome = "solved";
      t.board = board;
      for (const s of stack) s.onSolutionPath = true;
      continue;
    }

    if (action === "unsolvable") {
      root.outcome = "unsolvable";
      continue;
    }
  }

  return states;
}

/** The 9x9 board values at a given point (arc index) within a state's own propagation. */
export function valuesAtArcIndex(state: SolverState, arcIndex: number): number[][] {
  const board = state.board.map((row) => [...row]);
  for (const f of state.forced) {
    if (f.atArcIndex <= arcIndex) board[f.cell[0]][f.cell[1]] = f.value;
  }
  return board;
}

/** The 9x9 remaining-candidate grid at a given point within a state's own propagation. */
export function domainAtArcIndex(state: SolverState, arcIndex: number): number[][][] {
  const grid = fullDomainGrid(state.board);
  for (let i = 0; i <= arcIndex && i < state.arcs.length; i++) {
    const ev = state.arcs[i];
    if (ev.action === "revise" && ev.revised) {
      const [r, c] = ev.arc[0];
      const removedSet = new Set(ev.removed);
      grid[r][c] = grid[r][c].filter((v) => !removedSet.has(v));
    }
  }
  return grid;
}

/**
 * Classifies every cell on the board as it stood at (stateId, arcIndex),
 * walking the full ancestor chain so earlier guesses/forced cells are
 * labeled correctly too, not just the active state's own changes.
 */
export function classifyBoard(
  states: SolverState[],
  stateId: number,
  arcIndex: number,
  originalBoard: number[][],
): CellKind[][] {
  const kind: CellKind[][] = originalBoard.map((row) => row.map((v) => (v !== 0 ? "given" : "empty")));

  const chain: SolverState[] = [];
  let cursor: SolverState | undefined = states[stateId];
  while (cursor) {
    chain.unshift(cursor);
    cursor = cursor.parentId !== null ? states[cursor.parentId] : undefined;
  }

  for (const st of chain) {
    const isActive = st.id === stateId;
    const limit = isActive ? arcIndex : st.arcs.length - 1;

    if (st.kind === "branch" && st.cell) {
      kind[st.cell[0]][st.cell[1]] = isActive ? "guess-current" : "guess";
    }
    for (const f of st.forced) {
      if (f.atArcIndex <= limit) {
        kind[f.cell[0]][f.cell[1]] = isActive ? "forced-current" : "forced";
      }
    }
  }

  return kind;
}

export interface CellRemoval {
  value: number;
  arcIndex: number;
  byCell: [number, number];
}

/** Every candidate value removed from (row, col) during this state's own propagation, up to arcIndex. */
export function cellRemovalHistory(state: SolverState, row: number, col: number, uptoArcIndex: number): CellRemoval[] {
  const out: CellRemoval[] = [];
  state.arcs.forEach((ev, i) => {
    if (i > uptoArcIndex) return;
    if (ev.action === "revise" && ev.revised && ev.arc[0][0] === row && ev.arc[0][1] === col) {
      for (const v of ev.removed) out.push({ value: v, arcIndex: i, byCell: ev.arc[1] });
    }
  });
  return out;
}

/** The 20 cells sharing a row, column, or 3x3 box with (row, col) -- its static constraint peers. */
export function peersOf(row: number, col: number): [number, number][] {
  const seen = new Set<string>();
  const result: [number, number][] = [];

  const add = (r: number, c: number) => {
    if (r === row && c === col) return;
    const key = `${r},${c}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.push([r, c]);
  };

  for (let i = 0; i < 9; i++) {
    add(i, col);
    add(row, i);
  }

  const startRow = Math.floor(row / 3) * 3;
  const startCol = Math.floor(col / 3) * 3;
  for (let i = startRow; i < startRow + 3; i++) {
    for (let j = startCol; j < startCol + 3; j++) add(i, j);
  }

  return result;
}
