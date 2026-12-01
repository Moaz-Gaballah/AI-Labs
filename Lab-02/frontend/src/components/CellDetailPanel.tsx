import type { CSSProperties } from "react";
import type { CellRemoval } from "../lib/sudokuTrace";

interface CellDetailPanelProps {
  row: number;
  col: number;
  value: number; // 0 if still empty
  domain: number[]; // remaining candidates right now (0 or 1 entries if assigned)
  peers: [number, number][];
  removals: CellRemoval[];
  onClose: () => void;
}

const panelStyle: CSSProperties = {
  position: "fixed",
  top: 72,
  right: 20,
  width: 320,
  background: "#fff",
  border: "1px solid var(--border)",
  borderRadius: 10,
  boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
  padding: 16,
  zIndex: 60,
  display: "flex",
  flexDirection: "column",
  gap: 12,
  maxHeight: "70vh",
  overflowY: "auto",
};

export default function CellDetailPanel({ row, col, value, domain, peers, removals, onClose }: CellDetailPanelProps) {
  return (
    <div className="sudoku-node-detail" style={panelStyle}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong style={{ fontSize: 16, color: "var(--blue-dark)" }}>
          Cell ({row + 1}, {col + 1})
        </strong>
        <button
          onClick={onClose}
          aria-label="Close"
          style={{ border: "none", background: "transparent", fontSize: 20, lineHeight: 1, color: "var(--muted)", padding: 0, cursor: "pointer" }}
        >
          &times;
        </button>
      </div>

      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        {value !== 0 ? (
          <span>
            Assigned value: <strong style={{ color: "var(--blue-dark)" }}>{value}</strong>
          </span>
        ) : (
          <span>Not yet assigned.</span>
        )}
      </div>

      <div style={{ fontSize: 13 }}>
        <strong>Remaining domain:</strong>{" "}
        {domain.length > 0 ? domain.join(", ") : <span style={{ color: "#b91c1c" }}>empty (contradiction)</span>}
      </div>

      <div style={{ fontSize: 13 }}>
        <strong>Constraint peers</strong>{" "}
        <span style={{ color: "var(--muted)" }}>(same row, column, or 3x3 box -- {peers.length} cells)</span>
        <div
          style={{
            marginTop: 6,
            display: "grid",
            gridTemplateColumns: "repeat(10, 1fr)",
            gap: 2,
            fontSize: 10,
            color: "var(--muted)",
          }}
        >
          {peers
            .slice()
            .sort((a, b) => a[0] - b[0] || a[1] - b[1])
            .map(([r, c]) => (
              <span
                key={`${r}-${c}`}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 4,
                  padding: "2px 0",
                  textAlign: "center",
                }}
              >
                {r + 1},{c + 1}
              </span>
            ))}
        </div>
      </div>

      <div style={{ fontSize: 13 }}>
        <strong>Candidates cancelled so far</strong>
        {removals.length === 0 ? (
          <div style={{ color: "var(--muted)", marginTop: 4 }}>None yet in this state.</div>
        ) : (
          <ul style={{ margin: "6px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
            {removals.map((rm, idx) => (
              <li key={idx} style={{ color: "var(--muted)" }}>
                Value <strong style={{ color: "#b91c1c" }}>{rm.value}</strong> ruled out by arc with cell (
                {rm.byCell[0] + 1}, {rm.byCell[1] + 1})
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
