import { useEffect, useMemo, useState } from "react";
import type { TreeMap } from "../api";
import NodeInspector from "./NodeInspector";
import "./game-tree.css";

interface TreeViewProps {
  tree: TreeMap | null;
  favoredPath: number[] | null;
}

function TreeNode({
  id,
  tree,
  favored,
  selectedId,
  onSelect,
}: {
  id: string;
  tree: TreeMap;
  favored: Set<number>;
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const node = tree[id];
  const isMax = node.role === "MAX";
  const classes = [
    "tree-node",
    favored.has(node.id) ? "favored" : "",
    node.id === selectedId ? "selected" : "",
    node.cutoff_triggered ? "cutoff" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <li>
      <button className={classes} onClick={() => onSelect(node.id)} title={`Node #${node.id}`}>
        <span className="tree-node-shape">
          <span className={`tree-triangle ${isMax ? "max" : "min"}`} />
        </span>
        <span className="tree-node-label">
          #{node.id} {node.action === null ? "root" : `col=${node.action}`}
        </span>
        <span className="tree-node-score">{node.score ?? "—"}</span>
      </button>

      {node.children.length > 0 && (
        <ul>
          {node.children.map((childId) => (
            <TreeNode
              key={childId}
              id={String(childId)}
              tree={tree}
              favored={favored}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function TreeView({ tree, favoredPath }: TreeViewProps) {
  const favoredSet = useMemo(() => new Set(favoredPath ?? []), [favoredPath]);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    setSelectedId(null);
  }, [tree]);

  if (!tree || !("0" in tree)) {
    return (
      <div style={{ color: "var(--muted)", fontSize: 14, padding: 16 }}>
        No search tree yet &mdash; the minimax tree for the computer's last move will
        appear here (it is also printed to the backend console every turn).
      </div>
    );
  }

  const nodeCount = Object.keys(tree).length;

  return (
    <div>
      <div className="tree-legend">
        <span>
          <span className="tree-node-shape" style={{ background: "transparent" }}>
            <span className="tree-triangle max" />
          </span>
          MAX node
        </span>
        <span>
          <span className="tree-node-shape" style={{ background: "transparent" }}>
            <span className="tree-triangle min" />
          </span>
          MIN node
        </span>
        <span>
          <span className="tree-node-shape favored-swatch" style={{ background: "rgba(242,183,5,0.22)" }}>
            <span className="tree-triangle max" style={{ opacity: 0 }} />
          </span>
          chosen path
        </span>
        <span>{nodeCount} nodes &middot; click a node for its board + score</span>
      </div>

      <div className="game-tree-scroll">
        <ul className="game-tree">
          <TreeNode id="0" tree={tree} favored={favoredSet} selectedId={selectedId} onSelect={setSelectedId} />
        </ul>
      </div>

      {selectedId !== null && (
        <NodeInspector
          tree={tree}
          nodeId={selectedId}
          favored={favoredSet}
          onSelect={setSelectedId}
          onClose={() => setSelectedId(null)}
        />
      )}
    </div>
  );
}
