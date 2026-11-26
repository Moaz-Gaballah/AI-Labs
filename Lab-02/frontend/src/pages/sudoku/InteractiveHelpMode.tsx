import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import { primaryButtonStyle, secondaryButtonStyle } from "../../components/buttonStyles";
import { getSudokuHint, type SudokuHint } from "../../api";

function emptyBoard(): number[][] {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

export default function InteractiveHelpMode() {
  const [board, setBoard] = useState<number[][]>(emptyBoard());
  const [hint, setHint] = useState<SudokuHint | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handleCellChange = (row: number, col: number, value: number) => {
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = value;
      return next;
    });
    // The board changed, so any earlier hint no longer necessarily applies.
    setHint(null);
  };

  const askForHint = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await getSudokuHint(board);
      setHint(result);
      if (!result.implemented && result.message) setNotice(result.message);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
      setHint(null);
    } finally {
      setBusy(false);
    }
  };

  const handleClear = () => {
    setBoard(emptyBoard());
    setHint(null);
    setNotice(null);
  };

  const highlight = hint?.implemented && hint.row !== null && hint.col !== null ? { row: hint.row, col: hint.col } : null;

  return (
    <div>
      <p style={{ color: "var(--muted)", marginTop: 0, maxWidth: 560 }}>
        Solve the puzzle yourself, one cell at a time &mdash; the board is
        entirely yours to edit. Stuck? Ask the agent for a hint: it will
        point out a single cell to fill in next, without solving any of the
        rest for you.
      </p>

      <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
        <button disabled={busy} onClick={askForHint} style={primaryButtonStyle(busy)}>
          Get a hint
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

      {hint?.implemented && (
        <div
          style={{
            color: "var(--blue-dark)",
            background: "var(--blue-light)",
            padding: "10px 14px",
            borderRadius: 6,
            marginBottom: 16,
            fontSize: 15,
            maxWidth: 560,
            fontWeight: 600,
          }}
        >
          Try row {hint.row! + 1}, column {hint.col! + 1}: place {hint.value}. {hint.explanation}
        </div>
      )}

      <SudokuBoard board={board} editable onCellChange={handleCellChange} highlight={highlight} />
    </div>
  );
}
