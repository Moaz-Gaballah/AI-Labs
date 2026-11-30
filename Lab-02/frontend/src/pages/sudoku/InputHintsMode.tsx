import { useState } from "react";
import SudokuBoard from "../../components/SudokuBoard";
import SudokuModeLayout from "../../components/SudokuModeLayout";
import BoardJsonImport from "../../components/BoardJsonImport";
import {
  primaryButtonStyle,
  secondaryButtonStyle,
  noticeBoxStyle,
  hintBoxStyle,
} from "../../components/buttonStyles";
import { getSudokuHint, type SudokuHint } from "../../api";

function emptyBoard(): number[][] {
    return Array.from({ length: 9 }, () => Array(9).fill(0));
}

/**
 * Mode 4: the user brings a puzzle they already have (typed in by hand or
 * imported from a JSON file) and asks the agent for hints on it, one cell
 * at a time. Each hint is both shown as text and applied to the board.
 */
export default function InputHintsMode() {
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
            // Apply the hint to the board as well as showing it on the side.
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
    };

    const highlight = hint?.implemented && hint.row !== null && hint.col !== null ? { row: hint.row, col: hint.col } : null;

    const controls = (
        <>
            <p style={{ color: "var(--muted)", marginTop: 0, fontSize: 15 }}>
                Load a puzzle you already have &mdash; type it in or import a JSON
                file &mdash; then ask the agent for hints as you go. Each hint places
                a single digit on the board and explains why it belongs there.
            </p>

            <BoardJsonImport onLoad={handleImport} onError={setNotice} disabled={busy} />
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
