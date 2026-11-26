import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import { primaryButtonStyle, secondaryButtonStyle } from "../../components/buttonStyles";
import { newSudokuPuzzle, resetSudoku, solveSudoku, type SudokuDifficulty, type SudokuState } from "../../api";

const EMPTY_BOARD: number[][] = Array.from({ length: 9 }, () => Array(9).fill(0));

export default function AutoSolveMode() {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>("medium");
  const [state, setState] = useState<SudokuState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (fn: () => Promise<SudokuState>) => {
    setBusy(true);
    setNotice(null);
    try {
      const next = await fn();
      setState(next);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p style={{ color: "var(--muted)", marginTop: 0, maxWidth: 560 }}>
        The agent generates its own solvable puzzle, then solves it with arc
        consistency and backtracking. Every control below is wired to the
        backend already -- the generation/solving algorithm itself is the
        next piece to fill in.
      </p>

      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16, flexWrap: "wrap" }}>
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
          Difficulty
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as SudokuDifficulty)}
            disabled={busy}
            style={{ padding: "6px 10px", fontSize: 15, borderRadius: 6, border: "1px solid var(--border)" }}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </label>

        <button disabled={busy} onClick={() => run(() => newSudokuPuzzle(difficulty))} style={primaryButtonStyle(busy)}>
          Generate puzzle
        </button>
        <button disabled={busy || !state} onClick={() => run(solveSudoku)} style={primaryButtonStyle(busy || !state)}>
          Solve with AI
        </button>
        <button disabled={busy} onClick={() => run(resetSudoku)} style={secondaryButtonStyle(busy)}>
          Reset
        </button>
      </div>

      {notice && (
        <div
          style={{
            color: "#9a4b00",
            background: "#fff3e0",
            padding: "10px 14px",
            borderRadius: 6,
            marginBottom: 16,
            fontSize: 15,
            maxWidth: 560,
          }}
        >
          {notice}
        </div>
      )}

      <SudokuBoard board={state?.board ?? EMPTY_BOARD} />

      {state && (
        <div style={{ marginTop: 14, fontSize: 15, color: "var(--muted)" }}>
          Status: {state.solved ? "Solved" : "Not solved yet"} &nbsp;|&nbsp; Steps run: {state.step_count}
        </div>
      )}
    </div>
  );
}
