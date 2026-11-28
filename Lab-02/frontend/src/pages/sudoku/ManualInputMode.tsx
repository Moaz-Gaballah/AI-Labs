import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import SudokuModeLayout from "../../components/SudokuModeLayout";
import BoardJsonImport from "../../components/BoardJsonImport";
import { primaryButtonStyle, secondaryButtonStyle, noticeBoxStyle } from "../../components/buttonStyles";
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

  const handleImport = (loaded: number[][]) => {
    setBoard(loaded);
    setState(null);
    setNotice(null);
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
      await resetSudoku();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setState(null);
      setBoard(emptyBoard());
      setBusy(false);
    }
  };

  const displayedBoard = state?.board ?? board;
  const editable = !state;

  const controls = (
      <>
        <p style={{ color: "var(--muted)", marginTop: 0, fontSize: 15 }}>
          Type in your own puzzle (leave a cell blank for empty), or load one
          from a JSON file, then have the agent validate and solve it.
        </p>

        <BoardJsonImport onLoad={handleImport} onError={setNotice} disabled={busy || !editable} />
        <button disabled={busy} onClick={submitAndSolve} style={primaryButtonStyle(busy)}>
          Submit &amp; solve
        </button>
        <button disabled={busy} onClick={handleClear} style={secondaryButtonStyle(busy)}>
          Clear board
        </button>

        {notice && <div style={noticeBoxStyle}>{notice}</div>}
        {state && (
            <div style={{ fontSize: 14, color: "var(--muted)" }}>Status: {state.solved ? "Solved" : "Not solved yet"}</div>
        )}
      </>
  );

  return (
      <SudokuModeLayout
          controls={controls}
          board={<SudokuBoard board={displayedBoard} editable={editable} onCellChange={handleCellChange} />}
      />
  );
}
