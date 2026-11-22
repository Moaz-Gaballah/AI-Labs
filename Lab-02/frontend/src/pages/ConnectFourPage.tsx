import { useEffect, useRef, useState } from "react";
import Board from "../components/Board";
import Controls from "../components/Controls";
import TreeView from "../components/TreeView";
import { getState, playMove, startNewGame, type GameState } from "../api";

function statusText(state: GameState | null): string {
  if (!state) return "Starting game...";

  if (state.terminal) {
    if (state.winner === -1) return `Game over — tie (${state.fours_p1} vs ${state.fours_p2} connected-fours).`;
    const winnerName = state.winner === 0 ? "Player 1" : "Player 2";
    const youOrComputer = state.winner === state.computer_turn ? "computer" : "human";
    return `Game over — ${winnerName} (${youOrComputer}) wins with ${
      state.winner === 0 ? state.fours_p1 : state.fours_p2
    } connected-fours vs ${state.winner === 0 ? state.fours_p2 : state.fours_p1}.`;
  }

  if (state.is_computer_turn) return "Computer is thinking...";
  return "Your turn — click a column to drop a disc.";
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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tally, setTally] = useState<Tally>({ human: 0, computer: 0, ties: 0 });
  const countedThisGame = useRef(false);

  const reset = async (depth = maxDepth, compFirst = computerFirst) => {
    // Defensive clamp: an in-progress edit of the depth field (or a stray
    // empty/NaN value) must never reach the backend as an invalid request.
    const safeDepth = Math.min(12, Math.max(1, Number.isFinite(depth) ? Math.round(depth) : 4));
    if (safeDepth !== maxDepth) setMaxDepth(safeDepth);

    setBusy(true);
    setError(null);
    countedThisGame.current = false;
    try {
      const next = await startNewGame(safeDepth, compFirst ? 0 : 1);
      setState(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to start game.");
    } finally {
      setBusy(false);
    }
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
    reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fallback: if nothing has started yet (e.g. page opened without reset
  // having run), try to fetch current state.
  useEffect(() => {
    if (state === null && !busy) {
      getState().catch(() => void 0);
    }
  }, [state, busy]);

  const handlePlay = async (col: number) => {
    if (!state || busy || state.terminal || state.is_computer_turn) return;
    setBusy(true);
    setError(null);
    try {
      const next = await playMove(col);
      setState(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Move failed.");
    } finally {
      setBusy(false);
    }
  };

  const canPlay = !!state && !busy && !state.terminal && !state.is_computer_turn;

  return (
    <div style={{ maxWidth: 1180, margin: "0 auto", padding: "24px 20px 40px" }}>
      <h1 style={{ fontSize: 24, margin: "0 0 4px" }}>Connect-4 with Alpha-Beta Pruning on Minimax Tree</h1>
      <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: 14 }}>
        Board fills completely; the winner is whoever ends up with more connected-fours.
      </p>

      <Controls
        maxDepth={maxDepth}
        onMaxDepthChange={setMaxDepth}
        computerFirst={computerFirst}
        onComputerFirstChange={setComputerFirst}
        onReset={() => reset(maxDepth, computerFirst)}
        busy={busy}
      />

      {error && (
        <div style={{ color: "#b91c1c", background: "#fee2e2", padding: "8px 12px", borderRadius: 6, marginBottom: 16, fontSize: 14 }}>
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
          <div style={{ marginBottom: 12, fontSize: 15, fontWeight: 600 }}>{statusText(state)}</div>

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
            <div style={{ marginTop: 16, fontSize: 13, color: "var(--muted)" }}>
              Connected-fours so far — Player 1: {state.fours_p1} &nbsp;|&nbsp; Player 2: {state.fours_p2}
              <br />
              Player {state.computer_turn + 1} is the computer.
            </div>
          )}
        </div>

        <div style={{ flex: "1 1 420px", minWidth: 320 }}>
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Minimax search tree (last computer move)</h3>
          <TreeView tree={state?.tree ?? null} favoredPath={state?.favored_path ?? null} />
        </div>
      </div>

      <div
        style={{
          marginTop: 28,
          padding: "12px 16px",
          background: "var(--blue-light)",
          border: "1px solid var(--border)",
          borderRadius: 8,
          display: "flex",
          gap: 24,
          fontSize: 14,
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
