// Small, static (non-interactive) board render used inside the tree node
// inspector card, to show the position a given search node represents.

interface MiniBoardProps {
  board: number[][]; // 6 rows x 7 cols, row 0 = top
  cell?: number;
}

function discColor(value: number): string {
  if (value === 1) return "var(--p1-color)";
  if (value === 2) return "var(--p2-color)";
  return "#ffffff";
}

export default function MiniBoard({ board, cell = 22 }: MiniBoardProps) {
  return (
    <div style={{ background: "var(--blue)", padding: 5, borderRadius: 6, display: "inline-block" }}>
      {board.map((row, rowIdx) => (
        <div key={rowIdx} style={{ display: "flex" }}>
          {row.map((value, colIdx) => (
            <div
              key={colIdx}
              style={{
                width: cell,
                height: cell,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: cell - 4,
                  height: cell - 4,
                  borderRadius: "50%",
                  background: discColor(value),
                  border: "1px solid rgba(0,0,0,0.08)",
                }}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
