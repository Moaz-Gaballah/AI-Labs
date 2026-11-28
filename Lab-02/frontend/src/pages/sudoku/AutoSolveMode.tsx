import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import SudokuModeLayout from "../../components/SudokuModeLayout";
import { primaryButtonStyle, secondaryButtonStyle, noticeBoxStyle } from "../../components/buttonStyles";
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

  const controls = (
      <>
        <p style={{ color: "var(--muted)", marginTop: 0, fontSize: 15 }}>
          The agent generates its own solvable puzzle, then solves it with arc
          consistency and backtracking.
        </p>

        <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 15 }}>
          Difficulty
          <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as SudokuDifficulty)}
              disabled={busy}
              style={{ padding: "8px 10px", fontSize: 15, borderRadius: 6, border: "1px solid var(--border)" }}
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

        {notice && <div style={noticeBoxStyle}>{notice}</div>}

        {state && (
            <div style={{ fontSize: 14, color: "var(--muted)" }}>
              Status: {state.solved ? "Solved" : "Not solved yet"} &nbsp;|&nbsp; Steps run: {state.step_count}
            </div>
        )}
      </>
  );

  return <SudokuModeLayout controls={controls} board={<SudokuBoard board={state?.board ?? EMPTY_BOARD} />} />;
}
