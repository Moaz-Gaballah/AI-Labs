import "./sudoku.css";

interface SudokuAnimatedBoardProps {
  board: number[][]; // 9x9, 0 = empty
  highlightCell: { row: number; col: number } | null;
  solved: boolean;
}

export default function SudokuAnimatedBoard({
  board,
  highlightCell = null,
  solved = false,
}: SudokuAnimatedBoardProps) {
  const rows = board && board.length > 0 ? board : Array.from({ length: 9 }, () => Array(9).fill(0));

  return (
    <div className="sudoku-grid">
      {rows.map((rowArr, r) =>
        rowArr.map((value, c) => {
          const key = `${r}-${c}`;
          const isHighlighted =
            highlightCell && highlightCell.row === r && highlightCell.col === c;
          const classes = [
            "sudoku-cell",
            c % 3 === 0 ? "border-left" : "",
            c === 8 ? "border-right" : "",
            r % 3 === 0 ? "border-top" : "",
            r === 8 ? "border-bottom" : "",
            isHighlighted ? "animating" : "",
            solved ? "solved-cell" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <div key={key} className={classes}>
              {value === 0 ? "" : value}
            </div>
          );
        }),
      )}
    </div>
  );
}
