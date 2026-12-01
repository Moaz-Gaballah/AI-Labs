import { Fragment, useEffect, useMemo, useState } from "react";
import "./domain-inspector.css";
import CellDetailPanel from "./CellDetailPanel";
import {
  buildSolverStates,
  cellRemovalHistory,
  classifyBoard,
  domainAtArcIndex,
  peersOf,
  valuesAtArcIndex,
  type ArcEvent,
} from "../lib/sudokuTrace";

interface DomainInspectorProps {
  trace: Record<string, unknown>[];
  originalBoard: number[][];
}

function cellBorderClasses(r: number, c: number): string {
  return [
    c % 3 === 0 ? "border-left" : "",
    c === 8 ? "border-right" : "",
    r % 3 === 0 ? "border-top" : "",
    r === 8 ? "border-bottom" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

function arcLabel(ev: ArcEvent): string {
  if (ev.action === "contradiction") {
    return `Rejected! arc (${ev.cell[0] + 1},${ev.cell[1] + 1}) <- (${ev.arc[1][0] + 1},${ev.arc[1][1] + 1}) emptied the domain`;
  }
  const [[r1, c1], [r2, c2]] = ev.arc;
  if (!ev.revised) return `(${r1 + 1},${c1 + 1}) <- (${r2 + 1},${c2 + 1}): no change`;
  return `(${r1 + 1},${c1 + 1}) <- (${r2 + 1},${c2 + 1}): removed ${ev.removed.join(", ")} (${ev.remaining_domain.length} left)`;
}

export default function DomainInspector({ trace, originalBoard }: DomainInspectorProps) {
  const states = useMemo(() => buildSolverStates(trace, originalBoard), [trace, originalBoard]);

  const [sync, setSync] = useState(true);
  const [selectedStateId, setSelectedStateId] = useState<number | null>(null);
  const [selectedArcIndex, setSelectedArcIndex] = useState<number | null>(null);
  const [detailCell, setDetailCell] = useState<{ row: number; col: number } | null>(null);

  const latestStateId = states.length - 1;

  // While synced, always follow the newest state/arc the trace has grown
  // to -- this is the "synced with the animation" default. Any manual nav
  // action below flips `sync` off so the user can freely scrub.
  const activeStateId = sync ? latestStateId : Math.min(selectedStateId ?? latestStateId, latestStateId);
  const activeState = states[activeStateId];
  const latestArcIndex = activeState.arcs.length - 1;
  const activeArcIndex = sync ? latestArcIndex : Math.min(selectedArcIndex ?? latestArcIndex, latestArcIndex);

  // Keep the manual pointers clamped to reality once the trace grows (e.g.
  // after resuming sync and pausing again at a new point).
  useEffect(() => {
    if (!sync) return;
    setSelectedStateId(null);
    setSelectedArcIndex(null);
  }, [sync]);

  const goToState = (id: number) => {
    setSync(false);
    setSelectedStateId(Math.max(0, Math.min(id, latestStateId)));
    setSelectedArcIndex(null); // land on the last arc of the newly selected state
  };

  const goToArc = (index: number) => {
    setSync(false);
    setSelectedStateId(activeStateId);
    setSelectedArcIndex(Math.max(-1, Math.min(index, states[activeStateId].arcs.length - 1)));
  };

  const boardValues = valuesAtArcIndex(activeState, activeArcIndex);
  const cellKinds = classifyBoard(states, activeStateId, activeArcIndex, originalBoard);
  const currentArc: ArcEvent | null = activeArcIndex >= 0 ? activeState.arcs[activeArcIndex] : null;

  let loserCell: [number, number] | null = null;
  let enforcerCell: [number, number] | null = null;
  if (currentArc) {
    if (currentArc.action === "revise") {
      loserCell = currentArc.arc[0];
      enforcerCell = currentArc.arc[1];
    } else {
      loserCell = currentArc.cell;
      enforcerCell = currentArc.arc[1];
    }
  }

  const badge = (() => {
    if (activeState.outcome === "solved") return <span className="di-badge solved">Solved</span>;
    if (activeState.outcome === "rejected") return <span className="di-badge rejected">Rejected</span>;
    if (activeState.outcome === "unsolvable") return <span className="di-badge rejected">Unsolvable</span>;
    if (activeState.onSolutionPath) return <span className="di-badge path">On solution path</span>;
    return <span className="di-badge open">In progress</span>;
  })();

  const openDetail = (row: number, col: number) => {
    if (originalBoard[row][col] !== 0) return; // given clues have nothing to inspect
    setDetailCell({ row, col });
  };

  const detail = detailCell && (
    <CellDetailPanel
      row={detailCell.row}
      col={detailCell.col}
      value={boardValues[detailCell.row][detailCell.col]}
      domain={domainAtArcIndex(activeState, activeArcIndex)[detailCell.row][detailCell.col]}
      peers={peersOf(detailCell.row, detailCell.col)}
      removals={cellRemovalHistory(activeState, detailCell.row, detailCell.col, activeArcIndex)}
      onClose={() => setDetailCell(null)}
    />
  );

  return (
    <div className="domain-inspector">
      <div className="di-toolbar">
        <label>
          <input type="checkbox" checked={sync} onChange={(e) => setSync(e.target.checked)} />
          Sync with animation
        </label>
        <div className="di-nav">
          <button onClick={() => goToState(0)} disabled={activeStateId === 0}>
            «
          </button>
          <button onClick={() => goToState(activeStateId - 1)} disabled={activeStateId === 0}>
            Prev state
          </button>
          <span>
            State {activeStateId + 1} / {states.length}
          </span>
          <button onClick={() => goToState(activeStateId + 1)} disabled={activeStateId >= latestStateId}>
            Next state
          </button>
          <button onClick={() => goToState(latestStateId)} disabled={activeStateId >= latestStateId}>
            »
          </button>
        </div>
      </div>

      <div style={{ fontSize: 13, color: "var(--muted)" }}>
        {activeState.kind === "initial" ? (
          <span>Initial arc-consistency pass, before any guess.</span>
        ) : (
          <span>
            Guess: row {activeState.cell![0] + 1}, column {activeState.cell![1] + 1} &rarr; place {activeState.value}
          </span>
        )}
        {badge}
        {activeState.rejection && (
          <span style={{ marginLeft: 8 }}>
            (contradiction at ({activeState.rejection.cell[0] + 1}, {activeState.rejection.cell[1] + 1}))
          </span>
        )}
      </div>

      <div className="di-history-strip">
        {states.map((s) => (
          <button
            key={s.id}
            className={`di-history-chip ${s.id === activeStateId ? "active" : ""} ${
              s.outcome === "rejected" || s.outcome === "unsolvable" ? "rejected" : s.outcome === "solved" ? "solved" : ""
            }`}
            onClick={() => goToState(s.id)}
          >
            {s.kind === "initial" ? "Start" : `(${s.cell![0] + 1},${s.cell![1] + 1})=${s.value}`}
          </button>
        ))}
      </div>

      <div className="di-body">
        <div>
          <div className="domain-grid-wrap">
            <div className="di-colhead" />
            {Array.from({ length: 9 }, (_, c) => (
              <div className="di-colhead" key={`c${c}`}>
                {c + 1}
              </div>
            ))}
            {boardValues.map((rowArr, r) => (
              <Fragment key={r}>
                <div className="di-rowhead">{r + 1}</div>
                {rowArr.map((value, c) => {
                  const isLoser = loserCell && loserCell[0] === r && loserCell[1] === c;
                  const isEnforcer = enforcerCell && enforcerCell[0] === r && enforcerCell[1] === c;
                  const classes = [
                    "domain-cell",
                    cellKinds[r][c],
                    cellBorderClasses(r, c),
                    isLoser ? "arc-loser" : "",
                    !isLoser && isEnforcer ? "arc-enforcer" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <div key={`${r}-${c}`} className={classes} onClick={() => openDetail(r, c)}>
                      {value === 0 ? "" : value}
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>

          <div className="di-legend" style={{ marginTop: 10 }}>
            <span>
              <span className="swatch" style={{ background: "#f8fafc", border: "1px solid var(--blue-dark)" }} /> Given
            </span>
            <span>
              <span className="swatch" style={{ background: "var(--blue-light)" }} /> This guess
            </span>
            <span>
              <span className="swatch" style={{ background: "#fef3c7" }} /> Forced by AC-3
            </span>
            <span>
              <span className="swatch" style={{ background: "#fff", boxShadow: "inset 0 0 0 2px #dc2626" }} /> Losing a candidate
            </span>
            <span>
              <span className="swatch" style={{ background: "#fff", boxShadow: "inset 0 0 0 2px #2563eb" }} /> Enforcing cell
            </span>
          </div>
        </div>

        <div className="di-arc-queue">
          <h4>Arc queue ({activeState.arcs.length} total)</h4>
          <div className="di-arc-nav" style={{ display: "flex", gap: 6 }}>
            <button onClick={() => goToArc(-1)} disabled={activeArcIndex < 0}>
              Reset
            </button>
            <button onClick={() => goToArc(activeArcIndex - 1)} disabled={activeArcIndex < 0}>
              Prev arc
            </button>
            <button onClick={() => goToArc(activeArcIndex + 1)} disabled={activeArcIndex >= latestArcIndex}>
              Next arc
            </button>
          </div>
          <div className="di-arc-list">
            {activeState.arcs.length === 0 && <div style={{ fontSize: 12, color: "var(--muted)" }}>No arcs recorded.</div>}
            {activeState.arcs.map((ev, i) => (
              <div
                key={i}
                className={`di-arc-row ${ev.action === "contradiction" ? "contradiction" : i < activeArcIndex ? "done" : i === activeArcIndex ? "current" : "pending"}`}
              >
                {arcLabel(ev)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {detail}
    </div>
  );
}
