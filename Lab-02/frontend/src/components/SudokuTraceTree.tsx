import { useMemo, useState } from "react";
import type { SudokuTraceNode } from "../api";
import SudokuNodeDetail from "./SudokuNodeDetail";
import "./sudoku-tree.css";

/**
 * A detailed trace event from the backend's /api/sudoku/arc-trace endpoint.
 * Events include: revise, branch, backtrack, contradiction, solved,
 * backtrack_branch, backtrack_exhausted, unsolvable, finished.
 */
export interface ArcTraceEvent {
  step: number;
  action: string;
  cell?: [number, number];
  value?: number;
  arc?: [[number, number], [number, number]];
  revised?: boolean;
  removed?: number[];
  remaining_domain?: number[];
  remaining_candidates?: number[];
  [key: string]: unknown;
}

/**
 * Builds a search tree from the flat arc-consistency trace.
 *
 * The trace is a depth-first walk:
 *   - "branch"          -> a new decision node (cell, value tried), push onto path stack
 *   - "backtrack"       -> pop back to the parent node
 *   - "contradiction"   -> current node is a dead-end leaf, pop
 *   - "solved"          -> current node is the goal leaf; record favored path
 *   - "backtrack_branch"/"backtrack_exhausted" -> pop, mark backtracked
 *   - "revise"          -> updates the board snapshot on the current node
 *
 * Each node stores its board snapshot (matched from the parallel steps
 * array) so clicking it can replay that board state.
 */
function buildTree(
  trace: ArcTraceEvent[],
  boards: number[][][],
): { nodes: SudokuTraceNode[]; rootId: number | null; solvedNodeId: number | null; favoredPath: number[] } {
  const nodes: SudokuTraceNode[] = [];
  const stack: number[] = []; // node ids on the current root-to-node path

  let rootId: number | null = null;
  let solvedNodeId: number | null = null;
  let favoredPath: number[] = [];

  // Boards are consumed sequentially as new nodes are created (one board
  // per branch/root node), so the tree shows how the board evolved at each
  // decision point.
  let boardIndex = 0;
  const nextBoard = (): number[][] => {
    if (boardIndex < boards.length) return boards[boardIndex++];
    return boards[boards.length - 1] ?? [];
  };

  const addNode = (overrides: Partial<SudokuTraceNode>): number => {
    const id = nodes.length;
    const node: SudokuTraceNode = {
      id,
      parent: stack.length > 0 ? stack[stack.length - 1] : null,
      children: [],
      cell: null,
      value: null,
      board: nextBoard(),
      outcome: null,
      remainingCandidates: [],
      ...overrides,
    };
    nodes.push(node);
    if (node.parent !== null) {
      nodes[node.parent].children.push(id);
    }
    if (rootId === null) rootId = id;
    return id;
  };

  // Root node with the initial board.
  if (boards.length > 0) {
    addNode({ id: 0, cell: null, value: null, board: boards[0] });
    boardIndex = 1; // root already consumed boards[0]
    rootId = 0;
    stack.push(0);
  }

  for (const event of trace) {
    const { action } = event;
    const current = stack.length > 0 ? stack[stack.length - 1] : null;

    if (action === "branch") {
      const cell = (event.cell as [number, number] | undefined) ?? null;
      const value = (event.value as number | undefined) ?? null;
      const remaining = (event.remaining_candidates as number[] | undefined) ?? [];
      // `addNode` already links this node into its parent's `children`
      // (via `node.parent`, read from the same stack top as `current`).
      // Pushing it again here duplicated every branch node's id inside
      // its parent's `children` array, which is what produced React's
      // "two children with the same key" warnings and a garbled tree.
      const nodeId = addNode({ cell, value, remainingCandidates: remaining });
      stack.push(nodeId);
    } else if (action === "backtrack") {
      if (current !== null) nodes[current].outcome = "backtracked";
      if (stack.length > 0) stack.pop();
    } else if (action === "contradiction") {
      if (current !== null) {
        nodes[current].outcome = "contradiction";
        stack.pop();
      }
    } else if (action === "solved") {
      if (current !== null) {
        nodes[current].outcome = "solved";
        solvedNodeId = current;
        favoredPath = [...stack];
      }
    } else if (action === "backtrack_branch" || action === "backtrack_exhausted") {
      if (current !== null) nodes[current].outcome = "backtracked";
      if (stack.length > 0) stack.pop();
    } else if (action === "finished" || action === "unsolvable") {
      // End of search.
    }
    // "revise" events don't create new nodes; they only refine domains.
  }

  return { nodes, rootId, solvedNodeId, favoredPath };
}

interface SudokuTraceTreeProps {
  /** Boards captured at each animation step (parallel to trace events). */
  boards: number[][][];
  /** Detailed arc-consistency trace from /api/sudoku/arc-trace. */
  trace: ArcTraceEvent[];
  onNodeSelect?: (board: number[][], node: SudokuTraceNode) => void;
}

export default function SudokuTraceTree({ boards, trace, onNodeSelect }: SudokuTraceTreeProps) {
  const { nodes, rootId, solvedNodeId, favoredPath } = useMemo(
    () => buildTree(trace, boards),
    [trace, boards],
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const nodeMap = useMemo(() => {
    const map = new Map<number, SudokuTraceNode>();
    for (const n of nodes) map.set(n.id, n);
    return map;
  }, [nodes]);

  const favoredSet = useMemo(() => new Set(favoredPath), [favoredPath]);

  const selectedNode = selectedId !== null ? nodeMap.get(selectedId) ?? null : null;
  const selectedIndex = selectedId !== null ? nodes.findIndex((n) => n.id === selectedId) : -1;

  const goToPrev = () => {
    if (selectedIndex > 0) setSelectedId(nodes[selectedIndex - 1].id);
  };
  const goToNext = () => {
    if (selectedIndex >= 0 && selectedIndex < nodes.length - 1) setSelectedId(nodes[selectedIndex + 1].id);
  };

  const renderLevel = (nodeIds: number[], depth: number) => (
    <div key={`level-${depth}`} className="sudoku-tree-level">
      {nodeIds.map((id) => {
        const node = nodeMap.get(id)!;
        const isFavored = favoredSet.has(id);
        const isSolved = node.outcome === "solved";
        const isContradiction = node.outcome === "contradiction";
        const label = node.cell ? `R${node.cell[0] + 1}C${node.cell[1] + 1} = ${node.value}` : "root";
        return (
          <div key={id} className="sudoku-tree-item">
            {depth > 0 && <div className="sudoku-tree-connector" />}
            <button
              className={`sudoku-tree-btn ${isFavored ? "favored" : ""} ${isSolved ? "solved" : ""} ${isContradiction ? "contradiction" : ""}`}
              onClick={() => {
                setSelectedId(id);
                setDetailOpen(true);
                onNodeSelect?.(node.board, node);
              }}
            >
              {node.cell ? `${node.cell[0] + 1},${node.cell[1] + 1}` : "0"}
            </button>
            <div className={`sudoku-tree-label ${isFavored ? "favored" : ""}`}>{label}</div>
            {node.children.length > 0 && renderLevel(node.children, depth + 1)}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="sudoku-tree-wrap">
      <div className="sudoku-tree-legend">
        <span>
          <span className="sudoku-tree-node-shape favored" /> on solution path
        </span>
        <span>
          <span className="sudoku-tree-node-shape solved" /> solved
        </span>
        <span>
          <span className="sudoku-tree-node-shape contradiction" /> dead end
        </span>
        <span>{nodes.length} nodes &middot; click for board state</span>
      </div>

      {nodes.length === 0 ? (
        <div className="sudoku-tree-empty">No search steps yet — run the solver to build the tree.</div>
      ) : (
        <div className="sudoku-tree-scroll">
          <div className="sudoku-tree">
            {rootId !== null && renderLevel([rootId], 0)}
          </div>
        </div>
      )}

      <div className="sudoku-tree-stats">
        {solvedNodeId !== null
          ? `Solution found at node #${solvedNodeId} (depth ${favoredPath.length - 1})`
          : nodes.length > 0
          ? `${nodes.length} search nodes explored`
          : ""}
      </div>

      {detailOpen && selectedNode !== null && (
        <SudokuNodeDetail
          node={selectedNode}
          index={selectedIndex}
          total={nodes.length}
          onPrev={goToPrev}
          onNext={goToNext}
          onClose={() => setDetailOpen(false)}
        />
      )}
    </div>
  );
}
