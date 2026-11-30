import "./sudoku.css";
import { useCallback, useRef, useState } from "react";

interface SudokuBoardProps {
  board: number[][]; // 9x9, 0 = empty
  editable?: boolean;
  onCellChange?: (row: number, col: number, value: number) => void;
  // Highlights one cell (e.g. the agent's suggested next move in Mode 2 / 4).
  highlight?: { row: number; col: number } | null;
  // When true, arrow keys move focus and number keys fill the focused cell.
  keyboardNav?: boolean;
}

export default function SudokuBoard({
  board,
  editable = false,
  onCellChange,
  highlight = null,
  keyboardNav = false,
}: SudokuBoardProps) {
  const [focused, setFocused] = useState<{ row: number; col: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const rows = board && board.length > 0 ? board : Array.from({ length: 9 }, () => Array(9).fill(0));

  const setCell = useCallback(
    (r: number, c: number, value: number) => {
      onCellChange?.(r, c, value);
      if (keyboardNav) {
        setFocused({ row: r, col: c });
      }
    },
    [onCellChange, keyboardNav],
  );

  const moveFocus = useCallback(
    (dr: number, dc: number) => {
      if (!keyboardNav || !focused) return;
      let nr = focused.row + dr;
      let nc = focused.col + dc;
      // Wrap around within the 9x9 grid.
      if (nr < 0) nr = 8;
      if (nr > 8) nr = 0;
      if (nc < 0) nc = 8;
      if (nc > 8) nc = 0;
      setFocused({ row: nr, col: nc });
    },
    [focused, keyboardNav],
  );

  const handleKeyDown = (r: number, c: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!keyboardNav) return;

    const key = e.key;

    // Number keys 1-9 fill the cell.
    if (key >= "1" && key <= "9") {
      e.preventDefault();
      setCell(r, c, Number(key));
      return;
    }

    // 0, Backspace, Delete clear the cell.
    if (key === "0" || key === "Backspace" || key === "Delete") {
      e.preventDefault();
      setCell(r, c, 0);
      return;
    }

    // Arrow keys move focus.
    if (key === "ArrowUp") {
      e.preventDefault();
      moveFocus(-1, 0);
      return;
    }
    if (key === "ArrowDown") {
      e.preventDefault();
      moveFocus(1, 0);
      return;
    }
    if (key === "ArrowLeft") {
      e.preventDefault();
      moveFocus(0, -1);
      return;
    }
    if (key === "ArrowRight") {
      e.preventDefault();
      moveFocus(0, 1);
      return;
    }

    // Tab moves to next cell.
    if (key === "Tab") {
      e.preventDefault();
      const next = (c + 1) % 9;
      const nr = next === 0 ? Math.min(r + 1, 8) : r;
      setFocused({ row: nr, col: next });
      return;
    }
  };

  return (
    <div
      className="sudoku-grid"
      ref={containerRef}
      onKeyDown={(e) => {
        // If focus is on the container (not a cell), move to first cell on any key.
        if (!keyboardNav || focused) return;
        if ((e.key >= "1" && e.key <= "9") || e.key === "0") {
          e.preventDefault();
          setFocused({ row: 0, col: 0 });
        }
      }}
    >
      {rows.map((rowArr, r) =>
        rowArr.map((value, c) => {
          const key = `${r}-${c}`;
          const isFocused = keyboardNav && focused?.row === r && focused?.col === c;
          const isHighlighted =
            highlight && highlight.row === r && highlight.col === c;
          const classes = [
            "sudoku-cell",
            c % 3 === 0 ? "border-left" : "",
            c === 8 ? "border-right" : "",
            r % 3 === 0 ? "border-top" : "",
            r === 8 ? "border-bottom" : "",
            isFocused ? "keyboard-focus" : "",
            isHighlighted ? "highlight" : "",
          ]
            .filter(Boolean)
            .join(" ");

          if (!editable) {
            return (
              <div key={key} className={classes} tabIndex={-1}>
                {value === 0 ? "" : value}
              </div>
            );
          }

          return (
            <input
              key={key}
              className={classes}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={value === 0 ? "" : String(value)}
              placeholder={value === 0 ? "" : undefined}
              tabIndex={isFocused ? 0 : -1}
              onFocus={() => setFocused({ row: r, col: c })}
              onBlur={() => {
                if (focused?.row === r && focused?.col === c) setFocused(null);
              }}
              onChange={(e) => {
                const digit = e.target.value.replace(/[^1-9]/g, "");
                setCell(r, c, digit === "" ? 0 : Number(digit));
              }}
              onKeyDown={handleKeyDown(r, c)}
            />
          );
        }),
      )}
    </div>
  );
}
