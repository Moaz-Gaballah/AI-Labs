import type { CSSProperties } from "react";
import type { SudokuTraceNode } from "../api";

interface SudokuNodeDetailProps {
  node: SudokuTraceNode;
  index: number;
  total: number;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

const nodeStyle = {
  position: "fixed",
  top: 72,
  right: 20,
  width: 340,
  background: "#fff",
  border: "1px solid var(--border)",
  borderRadius: 10,
  boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
  padding: 16,
  zIndex: 60,
  display: "flex",
  flexDirection: "column",
  gap: 12,
} as CSSProperties;

function cellClass(value: number | null, role: "fixed" | "branch" | "empty" = "empty") {
  const base = "sudoku-mini-cell";
  const r = value !== 0 && role === "fixed" ? "fixed" : role === "branch" ? "branch" : "empty";
  return `${base} ${r}`;
}

export default function SudokuNodeDetail({
  node,
  index,
  total,
  onPrev,
  onNext,
  onClose,
}: SudokuNodeDetailProps) {
  const board = node.board ?? [];
  const isFirst = index <= 0;
  const isLast = index === total - 1;

  const navBtn = (label: string, disabled: boolean, onClick: () => void) => (
    <button
      disabled={disabled}
      onClick={onClick}
      style={{
        flex: 1,
        padding: "6px 8px",
        fontSize: 12,
        border: "1px solid var(--border)",
        borderRadius: 6,
        background: disabled ? "#f3f4f6" : "#fff",
        color: disabled ? "#9ca3af" : "var(--blue-dark)",
        cursor: disabled ? "default" : "pointer",
      }}
    >
      {label}
    </button>
  );

  return (
    <div className="sudoku-node-detail" style={nodeStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
        <strong style={{ fontSize: 16, color: "var(--blue-dark)" }}>
          Node #{node.id}
        </strong>
        <button
          onClick={onClose}
          style={{ border: "none", background: "transparent", fontSize: 20, lineHeight: 1, color: "var(--muted)", padding: 0, cursor: "pointer" }}
          aria-label="Close"
        >
          &times;
        </button>
      </div>

      {node.cell && node.value !== null ? (
        <div style={{ fontSize: 13, color: "var(--muted)" }}>
          Branch: row {node.cell[0] + 1}, column {node.cell[1] + 1} &rarr; place {node.value}
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "var(--muted)" }}>Root node — initial board</div>
      )}

      <div className="board-wrap">
        <div className="sudoku-mini-grid">
          {board.map((rowArr, r) =>
            rowArr.map((value, c) => {
              const classes = [
                cellClass(value, value !== 0 ? "fixed" : "empty"),
                c % 3 === 0 ? "border-left" : "",
                c === 8 ? "border-right" : "",
                r % 3 === 0 ? "border-top" : "",
                r === 8 ? "border-bottom" : "",
              ].filter(Boolean).join(" ");

              const isBranchCell = node.cell && node.cell[0] === r && node.cell[1] === c && node.value !== null;
              const branchClasses = [
                cellClass(value !== 0 ? value : 0, "branch"),
                c % 3 === 0 ? "border-left" : "",
                c === 8 ? "border-right" : "",
                r % 3 === 0 ? "border-top" : "",
                r === 8 ? "border-bottom" : "",
              ].filter(Boolean).join(" ");

              return (
                <div
                  key={`${r}-${c}`}
                  className={isBranchCell ? branchClasses : classes}
                >
                  {isBranchCell ? node.value : value === 0 ? "" : value}
                </div>
              );
            }),
          )}
        </div>
      </div>

      <div style={{ fontSize: 13, lineHeight: 1.6, color: "var(--muted)" }}>
        <div>
          <strong>Outcome:</strong>{" "}
          {node.outcome === "solved" ? "Solved" : node.outcome === "contradiction" ? "Contradiction (dead end)" : "Backtracked"}
        </div>
        {node.remainingCandidates && node.remainingCandidates.length > 0 && (
          <div>
            <strong>Remaining candidates:</strong> {node.remainingCandidates.join(", ")}
          </div>
        )}
      </div>

      <div
        style={{
          display: "flex",
          gap: 6,
          justifyContent: "center",
          marginTop: 8,
        }}
        className="nav"
      >
        {navBtn("← Prev", isFirst, onPrev)}
        {navBtn(`Node ${index + 1} of ${total}`, true, () => {})}
        {navBtn("Next →", isLast, onNext)}
      </div>
    </div>
  );
}
