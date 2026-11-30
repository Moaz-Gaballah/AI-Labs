import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import SudokuModeLayout from "../../components/SudokuModeLayout";
import {
  primaryButtonStyle,
  secondaryButtonStyle,
  noticeBoxStyle,
  hintBoxStyle,
} from "../../components/buttonStyles";
import {
  newSudokuPuzzle,
  getSudokuHint,
  type SudokuDifficulty,
  type SudokuHint,
  type SudokuState,
} from "../../api";

function emptyBoard(): number[][] {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

export default function InteractiveHelpMode() {
  const [board, setBoard] = useState<number[][]>(emptyBoard());
  const [hint, setHint] = useState<SudokuHint | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>("medium");
  const [puzzleState, setPuzzleState] = useState<SudokuState | null>(null);

  const handleCellChange = (row: number, col: number, value: number) => {
    setBoard((prev) => {
      const next = prev.map((r) => [...r]);
      next[row][col] = value;
      return next;
    });
    setHint(null);
  };

  const handleGenerate = async () => {
    setBusy(true);
    setNotice(null);
    setHint(null);
    try {
      const next = await newSudokuPuzzle(difficulty);
      setPuzzleState(next);
      setBoard(next.board);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  };

  const askForHint = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await getSudokuHint(board);
      setHint(result);
      if (!result.implemented && result.message) setNotice(result.message);
      // When a hint is received, fill it into the board as well as showing it.
      if (result.implemented && result.row !== null && result.col !== null && result.value !== null) {
        setBoard((prev) => {
          const next = prev.map((r) => [...r]);
          next[result.row!][result.col!] = result.value!;
          return next;
        });
      }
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
    setPuzzleState(null);
  };

  const highlight = hint?.implemented && hint.row !== null && hint.col !== null ? { row: hint.row, col: hint.col } : null;

  const controls = (
    <>
      <p style={{ color: "var(--muted)", marginTop: 0, fontSize: 15 }}>
        The agent generates a solvable puzzle for you. Fill in cells yourself,
        and when you&rsquo;re stuck, ask for a hint &mdash; the agent will
        place a single digit on the board and tell you why it belongs there.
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

      <button disabled={busy} onClick={handleGenerate} style={primaryButtonStyle(busy)}>
        Generate puzzle
      </button>
      <button disabled={busy} onClick={askForHint} style={primaryButtonStyle(busy)}>
        Get a hint (fills board)
      </button>
      <button disabled={busy} onClick={handleClear} style={secondaryButtonStyle(busy)}>
        Clear board
      </button>

      {notice && <div style={noticeBoxStyle}>{notice}</div>}
      {hint?.implemented && (
        <div style={hintBoxStyle}>
          Placed {hint.value} at row {hint.row! + 1}, column {hint.col! + 1}. {hint.explanation}
        </div>
      )}

      {puzzleState && (
        <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 10 }}>
          Difficulty: {difficulty} &nbsp;|&nbsp; Puzzle generated
        </div>
      )}
    </>
  );

  return (
    <SudokuModeLayout
      controls={controls}
      board={
        <SudokuBoard
          board={board}
          editable
          keyboardNav
          onCellChange={handleCellChange}
          highlight={highlight}
        />
      }
    />
  );
}
