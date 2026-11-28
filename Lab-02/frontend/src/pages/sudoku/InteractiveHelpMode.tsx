import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import SudokuModeLayout from "../../components/SudokuModeLayout";
import BoardJsonImport from "../../components/BoardJsonImport";
import { primaryButtonStyle, secondaryButtonStyle, noticeBoxStyle, hintBoxStyle } from "../../components/buttonStyles";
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
    setHint(null);
  };

  const handleImport = (loaded: number[][]) => {
    setBoard(loaded);
    setHint(null);
    setNotice(null);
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

  const controls = (
      <>
        <p style={{ color: "var(--muted)", marginTop: 0, fontSize: 15 }}>
          Solve the puzzle yourself, one cell at a time. Stuck? Ask the agent
          for a hint: it will point out a single cell to fill in next, without
          solving the rest for you.
        </p>

        <BoardJsonImport onLoad={handleImport} onError={setNotice} disabled={busy} />
        <button disabled={busy} onClick={askForHint} style={primaryButtonStyle(busy)}>
          Get a hint
        </button>
        <button disabled={busy} onClick={handleClear} style={secondaryButtonStyle(busy)}>
          Clear board
        </button>

        {notice && <div style={noticeBoxStyle}>{notice}</div>}
        {hint?.implemented && (
            <div style={hintBoxStyle}>
              Try row {hint.row! + 1}, column {hint.col! + 1}: place {hint.value}. {hint.explanation}
            </div>
        )}
      </>
  );

  return (
      <SudokuModeLayout
          controls={controls}
          board={<SudokuBoard board={board} editable onCellChange={handleCellChange} highlight={highlight} />}
      />
  );
}
