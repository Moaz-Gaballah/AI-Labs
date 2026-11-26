import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import { primaryButtonStyle, secondaryButtonStyle } from "../../components/buttonStyles";
import { loadManualSudokuBoard, resetSudoku, solveSudoku, type SudokuState } from "../../api";

function emptyBoard(): number[][] {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

export default function ManualInputMode() {
  const [board, setBoard] = useState<number[][]>(emptyBoard());
  const [state, setState] = useState<SudokuState | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCellChange = (row: number, col: number, value: number) => {
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = value;
      return next;
    });
  };

  const submitAndSolve = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await loadManualSudokuBoard(board);
      const solved = await solveSudoku();
      setState(solved);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleClear = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const next = await resetSudoku();
      setState(null);
      void next;
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBoard(emptyBoard());
      setBusy(false);
    }
  };

  // Once the backend has responded, show its board (read-only); otherwise
  // the user is still editing their own input.
  const displayedBoard = state?.board ?? board;
  const editable = !state;

  return (
    <div>
      <p style={{ color: "var(--muted)", marginTop: 0, maxWidth: 560 }}>
        Type in your own puzzle (leave a cell blank for empty), then have the
        agent validate and solve it with arc consistency and backtracking.
      </p>

      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <button disabled={busy} onClick={submitAndSolve} style={primaryButtonStyle(busy)}>
          Submit &amp; solve
        </button>
        <button disabled={busy} onClick={handleClear} style={secondaryButtonStyle(busy)}>
          Clear board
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

      <SudokuBoard board={displayedBoard} editable={editable} onCellChange={handleCellChange} />

      {state && (
        <div style={{ marginTop: 14, fontSize: 15, color: "var(--muted)" }}>
          Status: {state.solved ? "Solved" : "Not solved yet"}
        </div>
      )}
    </div>
  );
}
