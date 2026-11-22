import type { CSSProperties } from "react";
import MiniBoard from "./MiniBoard";
import type { TreeMap } from "../api";

interface NodeInspectorProps {
  tree: TreeMap;
  nodeId: number;
  favored: Set<number>;
  onSelect: (id: number) => void;
  onClose: () => void;
}

function siblingIds(tree: TreeMap, nodeId: number): number[] {
  const node = tree[String(nodeId)];
  if (node.parent === null) return [nodeId];
  return tree[String(node.parent)].children;
}

export default function NodeInspector({ tree, nodeId, favored, onSelect, onClose }: NodeInspectorProps) {
  const node = tree[String(nodeId)];
  if (!node) return null;

  const siblings = siblingIds(tree, nodeId);
  const myIndex = siblings.indexOf(nodeId);
  const prevSibling = myIndex > 0 ? siblings[myIndex - 1] : null;
  const nextSibling = myIndex >= 0 && myIndex < siblings.length - 1 ? siblings[myIndex + 1] : null;
  const firstChild = node.children.length > 0 ? node.children[0] : null;
  const bestChild = node.best_child;

  const navBtn = (label: string, target: number | null) => (
    <button
      disabled={target === null}
      onClick={() => target !== null && onSelect(target)}
      style={navBtnStyle(target === null)}
    >
      {label}
    </button>
  );

  return (
    <div
      style={{
        position: "fixed",
        top: 72,
        right: 20,
        width: 300,
        background: "#fff",
        border: "1px solid var(--border)",
        borderRadius: 10,
        boxShadow: "0 8px 24px rgba(15,23,42,0.18)",
        padding: 16,
        zIndex: 50,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <strong style={{ fontSize: 14 }}>
          Node #{node.id} {node.action === null ? "(ROOT)" : `(col ${node.action})`}
        </strong>
        <button
          onClick={onClose}
          style={{ border: "none", background: "transparent", fontSize: 16, lineHeight: 1, color: "var(--muted)" }}
          aria-label="Close"
        >
          &times;
        </button>
      </div>

      <div style={{ display: "flex", justifyContent: "center", marginBottom: 10 }}>
        <MiniBoard board={node.board ?? []} />
      </div>

      <div style={{ fontSize: 13, lineHeight: 1.7 }}>
        <div>
          Role: <strong>{node.role}</strong> {node.role === "MAX" ? "▲" : "▼"}
        </div>
        <div>Depth: {node.depth}</div>
        <div>Score: {node.score ?? "—"}</div>
        <div>Heuristic value: {node.heuristic_score ?? "—"}</div>
        {node.cutoff_triggered && <div style={{ color: "#b91c1c", fontWeight: 600 }}>Alpha-beta cutoff triggered</div>}
        {favored.has(node.id) && <div style={{ color: "var(--blue-dark)", fontWeight: 600 }}>On the chosen (favored) path</div>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 12 }}>
        {navBtn("← Prev sibling", prevSibling)}
        {navBtn("Next sibling →", nextSibling)}
        {navBtn("↑ Parent", node.parent)}
        {navBtn("↓ First child", firstChild)}
        <div style={{ gridColumn: "1 / span 2" }}>{navBtn("★ Jump to best child", bestChild)}</div>
      </div>
    </div>
  );
}

function navBtnStyle(disabled: boolean): CSSProperties {
  return {
    fontSize: 12,
    padding: "6px 8px",
    border: "1px solid var(--border)",
    borderRadius: 6,
    background: disabled ? "#f3f4f6" : "var(--blue-light)",
    color: disabled ? "#9ca3af" : "var(--blue-dark)",
    cursor: disabled ? "default" : "pointer",
  };
}
