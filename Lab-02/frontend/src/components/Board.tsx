interface BoardProps {
  board: number[][]; // 6 rows x 7 cols, row 0 = top
  columnScores: Record<string, number> | null;
  lastComputerMove: number | null;
  canPlay: boolean;
  onPlay: (col: number) => void;
}

const CELL = 56;

function discColor(value: number): string {
  if (value === 1) return "var(--p1-color)";
  if (value === 2) return "var(--p2-color)";
  return "#ffffff";
}

export default function Board({ board, columnScores, lastComputerMove, canPlay, onPlay }: BoardProps) {
  const cols = 7;

  // Topmost occupied cell in a column is always the most recently dropped
  // piece there (pieces stack bottom-up), used to ring-highlight the
  // computer's last move without needing row info from the backend.
  const highlightRow =
    lastComputerMove !== null ? board.findIndex((row) => row[lastComputerMove] !== 0) : -1;

  return (
    <div style={{ display: "inline-block" }}>
      {/* per-column heuristic/minimax score row */}
      <div style={{ display: "flex", marginBottom: 4 }}>
        {Array.from({ length: cols }, (_, col) => {
          const score = columnScores?.[String(col)];
          return (
            <div
              key={col}
              style={{
                width: CELL,
                textAlign: "center",
                fontSize: 14,
                fontWeight: 600,
                color: score === undefined ? "var(--muted)" : "var(--blue-dark)",
              }}
              title="Minimax/heuristic value for choosing this column"
            >
              {score !== undefined ? score.toFixed(0) : " "}
            </div>
          );
        })}
      </div>

      {/* clickable column headers (arrows) */}
      <div style={{ display: "flex" }}>
        {Array.from({ length: cols }, (_, col) => {
          const full = board[0][col] !== 0;
          const clickable = canPlay && !full;
          return (
            <button
              key={col}
              disabled={!clickable}
              onClick={() => onPlay(col)}
              style={{
                width: CELL,
                height: 28,
                background: "transparent",
                border: "none",
                color: clickable ? "var(--blue)" : "transparent",
                fontSize: 20,
                lineHeight: "20px",
                cursor: clickable ? "pointer" : "default",
              }}
            >
              &#9660;
            </button>
          );
        })}
      </div>

      {/* board frame */}
      <div
        style={{
          background: "var(--blue)",
          padding: 8,
          borderRadius: 10,
          display: "inline-block",
        }}
      >
        {board.map((row, rowIdx) => (
          <div key={rowIdx} style={{ display: "flex" }}>
            {row.map((cell, colIdx) => (
              <div
                key={colIdx}
                onClick={() => (canPlay && board[0][colIdx] === 0 ? onPlay(colIdx) : undefined)}
                style={{
                  width: CELL,
                  height: CELL,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: canPlay && board[0][colIdx] === 0 ? "pointer" : "default",
                }}
              >
                <div
                  style={{
                    width: CELL - 10,
                    height: CELL - 10,
                    borderRadius: "50%",
                    background: discColor(cell),
                    border:
                      lastComputerMove === colIdx && rowIdx === highlightRow
                        ? "3px solid var(--blue-dark)"
                        : "1px solid rgba(0,0,0,0.08)",
                    transition: "background-color 120ms ease",
                  }}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
