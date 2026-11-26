import { useState, type ReactNode } from "react";
import AutoSolveMode from "./sudoku/AutoSolveMode";
import InteractiveHelpMode from "./sudoku/InteractiveHelpMode";
import ManualInputMode from "./sudoku/ManualInputMode";

type SudokuModeTab = "mode1" | "mode2" | "mode3";

function ModeButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: active ? "var(--blue)" : "#fff",
        color: active ? "#fff" : "var(--blue-dark)",
        border: "1px solid var(--border)",
        borderRadius: 6,
        padding: "9px 16px",
        fontSize: 15,
        fontWeight: 600,
      }}
    >
      {children}
    </button>
  );
}

export default function SudokuPage() {
  const [modeTab, setModeTab] = useState<SudokuModeTab>("mode1");

  return (
    <div style={{ maxWidth: 820, margin: "0 auto", padding: "24px 20px 40px" }}>
      <h1 style={{ fontSize: 30, margin: "0 0 6px" }}>Sudoku &mdash; CSP with Arc Consistency</h1>
      <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: 16 }}>
        9&times;9 Sudoku solved as a constraint-satisfaction problem (arc consistency + backtracking).
      </p>

      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        <ModeButton active={modeTab === "mode1"} onClick={() => setModeTab("mode1")}>
          Mode 1 &middot; Watch the AI solve
        </ModeButton>
        <ModeButton active={modeTab === "mode2"} onClick={() => setModeTab("mode2")}>
          Mode 2 &middot; Solve it yourself, with hints
        </ModeButton>
        <ModeButton active={modeTab === "mode3"} onClick={() => setModeTab("mode3")}>
          Mode 3 &middot; Enter a puzzle &amp; watch AI solve
        </ModeButton>
      </div>

      {modeTab === "mode1" && <AutoSolveMode />}
      {modeTab === "mode2" && <InteractiveHelpMode />}
      {modeTab === "mode3" && <ManualInputMode />}
    </div>
  );
}
