import { useEffect, useRef, useState } from "react";
import Board from "../components/Board";
import Controls from "../components/Controls";
import TreeView from "../components/TreeView";
import DepthWarningDialog from "../components/DepthWarningDialog";
import {
  getState,
  getTreeStep,
  playComputerMove,
  playHumanMove,
  startNewGame,
  type GameState,
  type TreeStep,
} from "../api";

type Phase = "starting" | "human-move" | "computer-move" | "idle";

const DEPTH_WARNING_THRESHOLD = 5;
const DEPTH_MAX = 20;

function clampDepth(depth: number): number {
  return Math.min(DEPTH_MAX, Math.max(1, Number.isFinite(depth) ? Math.round(depth) : 4));
}

function statusText(state: GameState | null, phase: Phase): string {
  if (phase === "starting" || !state) return "Starting game...";
  if (phase === "human-move") return "Registering your move...";
  if (phase === "computer-move") return "Computer is thinking...";

  if (state.terminal) {
    if (state.winner === -1) return `Game over — tie (${state.fours_p1} vs ${state.fours_p2} connected-fours).`;
    const winnerName = state.winner === 0 ? "Player 1" : "Player 2";
    const youOrComputer = state.winner === state.computer_turn ? "computer" : "human";
    return `Game over — ${winnerName} (${youOrComputer}) wins with ${
      state.winner === 0 ? state.fours_p1 : state.fours_p2
    } connected-fours vs ${state.winner === 0 ? state.fours_p2 : state.fours_p1}.`;
  }

  if (state.is_computer_turn) return "Computer's turn.";
  return "Your turn — click a column to drop a disc.";
}

function turnBadge(state: GameState | null, phase: Phase): { label: string; bg: string } {
  if (!state || phase === "starting") return { label: "Starting…", bg: "var(--muted)" };
  if (state.terminal) return { label: "Game over", bg: "#6b7280" };
  if (phase === "computer-move" || state.is_computer_turn) return { label: "Computer's turn", bg: "var(--blue)" };
  return { label: "Your turn", bg: "#15803d" };
}

interface Tally {
  human: number;
  computer: number;
  ties: number;
}

export default function ConnectFourPage() {
  // A depth of 4 keeps the fully-rendered tree in the few-hundred-node
  // range (readable) while still giving the computer some look-ahead.
  const [maxDepth, setMaxDepth] = useState(4);
  const [computerFirst, setComputerFirst] = useState(false);
  const [state, setState] = useState<GameState | null>(null);
  const [phase, setPhase] = useState<Phase>("starting");
  const [error, setError] = useState<string | null>(null);
  const [tally, setTally] = useState<Tally>({ human: 0, computer: 0, ties: 0 });
  const countedThisGame = useRef(false);

  // Which computer turn's tree is currently shown, and its data (so the
  // user can step back through every search this game, not just the
  // latest one).
  const [treeStep, setTreeStep] = useState<number | null>(null);
  const [stepData, setStepData] = useState<TreeStep | null>(null);
  const [treeLoading, setTreeLoading] = useState(false);

  // Depth values above the warning threshold ask for confirmation first,
  // since a fully-rendered tree gets very large very fast.
  const [pendingDepth, setPendingDepth] = useState<number | null>(null);

  const loadStep = async (step: number, latestState?: GameState) => {
    if (latestState && step === latestState.search_count - 1 && latestState.tree) {
      setStepData({
        step,
        total: latestState.search_count,
        tree: latestState.tree,
        favored_path: latestState.favored_path ?? [],
        column_scores: latestState.column_scores ?? {},
        computer_move: latestState.last_computer_move ?? -1,
      });
      setTreeStep(step);
      return;
    }

    setTreeLoading(true);
    try {
      const data = await getTreeStep(step);
      setStepData(data);
      setTreeStep(step);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load that step's tree.");
    } finally {
      setTreeLoading(false);
    }
  };

  const reset = async (depth: number, compFirst: boolean) => {
    setPhase("starting");
    setError(null);
    countedThisGame.current = false;
    setTreeStep(null);
    setStepData(null);
    try {
      const next = await startNewGame(depth, compFirst ? 0 : 1);
      setState(next);
      if (next.search_count > 0) await loadStep(next.search_count - 1, next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start game.");
    } finally {
      setPhase("idle");
    }
  };

  const requestReset = (depth = maxDepth, compFirst = computerFirst) => {
    const safeDepth = clampDepth(depth);
    if (safeDepth !== maxDepth) setMaxDepth(safeDepth);

    if (safeDepth > DEPTH_WARNING_THRESHOLD) {
      setPendingDepth(safeDepth);
      return;
    }

    void reset(safeDepth, compFirst);
  };

  // Tallies human vs. computer wins across games (resets), counting each
  // finished game exactly once.
  useEffect(() => {
    if (!state || !state.terminal || countedThisGame.current) return;
    countedThisGame.current = true;

    setTally((prev) => {
      if (state.winner === -1) return { ...prev, ties: prev.ties + 1 };
      const computerWon = state.winner === state.computer_turn;
      return computerWon ? { ...prev, computer: prev.computer + 1 } : { ...prev, human: prev.human + 1 };
    });
  }, [state]);

  useEffect(() => {
    void reset(maxDepth, computerFirst);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback: if nothing has started yet (e.g. page opened without reset
  // having run), try to fetch current state.
  useEffect(() => {
    if (state === null && phase === "idle") {
      getState().catch(() => void 0);
    }
  }, [state, phase]);

  const handlePlay = async (col: number) => {
    if (!state || phase !== "idle" || state.terminal || state.is_computer_turn) return;

    setError(null);
    setPhase("human-move");
    const preMoveState = state;

    // Optimistic render: drop the disc the instant it's clicked instead of
    // waiting on the network round trip to /move -- every move still has
    // to be confirmed by the backend (that's unavoidable once frontend and
    // backend are fully decoupled), but there's no reason the player's own
    // click should visibly wait on it. The real response below overwrites
    // this with the authoritative board either way; on failure it's rolled
    // back to preMoveState.
    const optimisticBoard = state.board.map((row) => [...row]);
    for (let row = 5; row >= 0; row--) {
      if (optimisticBoard[row][col] === 0) {
        optimisticBoard[row][col] = state.turn + 1;
        break;
      }
    }
    setState({ ...state, board: optimisticBoard });

    try {
      const afterHuman = await playHumanMove(col);
      setState(afterHuman);

      if (!afterHuman.terminal) {
        setPhase("computer-move");
        const afterComputer = await playComputerMove();
        setState(afterComputer);
        await loadStep(afterComputer.search_count - 1, afterComputer);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Move failed.");
      setState(preMoveState);
    } finally {
      setPhase("idle");
    }
  };

  const canPlay = !!state && phase === "idle" && !state.terminal && !state.is_computer_turn;
  const badge = turnBadge(state, phase);

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 20px 40px" }}>
      <h1 style={{ fontSize: 30, margin: "0 0 6px" }}>Connect-4 with Alpha-Beta Pruning on Minimax Tree</h1>
      <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: 16 }}>
        Board fills completely; the winner is whoever ends up with more connected-fours.
      </p>

      <Controls
        maxDepth={maxDepth}
        onMaxDepthChange={setMaxDepth}
        computerFirst={computerFirst}
        onComputerFirstChange={setComputerFirst}
        onReset={() => requestReset(maxDepth, computerFirst)}
        busy={phase !== "idle"}
        depthMax={DEPTH_MAX}
      />

      {pendingDepth !== null && (
        <DepthWarningDialog
          depth={pendingDepth}
          onCancel={() => setPendingDepth(null)}
          onContinue={() => {
            const depth = pendingDepth;
            setPendingDepth(null);
            void reset(depth, computerFirst);
          }}
        />
      )}

      {error && (
        <div style={{ color: "#b91c1c", background: "#fee2e2", padding: "10px 14px", borderRadius: 6, marginBottom: 16, fontSize: 16 }}>
          {error}
        </div>
      )}

      <div
        style={{
          display: "flex",
          gap: 24,
          flexWrap: "wrap",
          alignItems: "flex-start",
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
            <span
              style={{
                background: badge.bg,
                color: "#fff",
                padding: "4px 14px",
                borderRadius: 999,
                fontSize: 15,
                fontWeight: 700,
              }}
            >
              {badge.label}
            </span>
            <span style={{ fontSize: 18, fontWeight: 600 }}>{statusText(state, phase)}</span>
            {phase === "computer-move" && <span className="spinner" aria-hidden="true" />}
          </div>

          {state && (
            <Board
              board={state.board}
              columnScores={state.column_scores}
              lastComputerMove={state.last_computer_move}
              canPlay={canPlay}
              onPlay={handlePlay}
            />
          )}

          {state && (
            <div style={{ marginTop: 16, fontSize: 16, color: "var(--muted)" }}>
              Connected-fours so far — Player 1: {state.fours_p1} &nbsp;|&nbsp; Player 2: {state.fours_p2}
              <br />
              Player {state.computer_turn + 1} is the computer.
            </div>
          )}
        </div>

        <div style={{ flex: "1 1 420px", minWidth: 320 }}>
          <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>Minimax search tree</h3>

          {stepData && stepData.total > 0 && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 10, fontSize: 15 }}>
              <button
                disabled={treeLoading || treeStep === 0}
                onClick={() => treeStep !== null && loadStep(treeStep - 1)}
                style={navArrowStyle(treeLoading || treeStep === 0)}
              >
                &larr; Prev step
              </button>
              <span style={{ fontWeight: 600 }}>
                Computer move {(treeStep ?? 0) + 1} of {stepData.total} (played column {stepData.computer_move})
              </span>
              <button
                disabled={treeLoading || treeStep === stepData.total - 1}
                onClick={() => treeStep !== null && loadStep(treeStep + 1)}
                style={navArrowStyle(treeLoading || treeStep === stepData.total - 1)}
              >
                Next step &rarr;
              </button>
            </div>
          )}

          <TreeView tree={stepData?.tree ?? null} favoredPath={stepData?.favored_path ?? null} />
        </div>
      </div>

      <div
        style={{
          marginTop: 28,
          padding: "14px 18px",
          background: "var(--blue-light)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          display: "flex",
          gap: 28,
          fontSize: 17,
          fontWeight: 600,
        }}
      >
        <span>Wins — Human: {tally.human}</span>
        <span>Computer: {tally.computer}</span>
        <span>Ties: {tally.ties}</span>
      </div>
    </div>
  );
}

function navArrowStyle(disabled: boolean) {
  return {
    fontSize: 14,
    padding: "6px 10px",
    border: "1px solid var(--border)",
    borderRadius: 6,
    background: disabled ? "#f3f4f6" : "#fff",
    color: disabled ? "#9ca3af" : "var(--blue-dark)",
    cursor: disabled ? "default" : "pointer",
  } as const;
}
