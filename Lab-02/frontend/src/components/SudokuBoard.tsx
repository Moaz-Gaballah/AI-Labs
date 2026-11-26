import "./sudoku.css";

interface SudokuBoardProps {
  board: number[][]; // 9x9, 0 = empty
  editable?: boolean;
  onCellChange?: (row: number, col: number, value: number) => void;
  // Highlights one cell (e.g. the agent's suggested next move in Mode 2).
  highlight?: { row: number; col: number } | null;
}

export default function SudokuBoard({ board, editable = false, onCellChange, highlight = null }: SudokuBoardProps) {
  return (
    <div className="sudoku-grid">
      {board.map((rowArr, r) =>
        rowArr.map((value, c) => {
          const key = `${r}-${c}`;
          const classes = [
            "sudoku-cell",
            c % 3 === 0 ? "border-left" : "",
            c === 8 ? "border-right" : "",
            r % 3 === 0 ? "border-top" : "",
            r === 8 ? "border-bottom" : "",
            highlight && highlight.row === r && highlight.col === c ? "highlight" : "",
          ]
            .filter(Boolean)
            .join(" ");

          if (!editable) {
            return (
              <div key={key} className={classes}>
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
              onChange={(e) => {
                const digit = e.target.value.replace(/[^1-9]/g, "");
                onCellChange?.(r, c, digit === "" ? 0 : Number(digit));
              }}
            />
          );
        }),
      )}
    </div>
  );
}
