import { useState } from "react";
import AutoSolveMode from "./sudoku/AutoSolveMode";
import InteractiveHelpMode from "./sudoku/InteractiveHelpMode";
import ManualInputMode from "./sudoku/ManualInputMode";
import InputHintsMode from "./sudoku/InputHintsMode";

type SudokuModeTab = "mode1" | "mode2" | "mode3" | "mode4";

const MODE_OPTIONS: { id: SudokuModeTab; label: string }[] = [
    { id: "mode1", label: "Mode 1 \u00b7 Watch the AI solve the game" },
    { id: "mode2", label: "Mode 2 \u00b7 Enter your board & watch AI solve" },
    { id: "mode3", label: "Mode 3 \u00b7 Generated board \u00b7 Solve with hints" },
    { id: "mode4", label: "Mode 4 \u00b7 Your board \u00b7 Ask for hints" },
];

export default function SudokuPage() {
    const [modeTab, setModeTab] = useState<SudokuModeTab>("mode1");

    return (
        <div style={{ maxWidth: 1080, margin: "0 auto", padding: "24px 20px 40px" }}>
            <h1 style={{ fontSize: 30, margin: "0 0 6px" }}>Sudoku &mdash; CSP with Arc Consistency</h1>
            <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: 16 }}>
                9&times;9 Sudoku solved as a constraint-satisfaction problem (arc consistency + backtracking).
            </p>

            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 28 }}>
                <label htmlFor="sudoku-mode-select" style={{ fontSize: 15, fontWeight: 600, color: "var(--blue-dark)" }}>
                    Mode
                </label>
                <select
                    id="sudoku-mode-select"
                    value={modeTab}
                    onChange={(e) => setModeTab(e.target.value as SudokuModeTab)}
                    style={{
                        padding: "8px 12px",
                        fontSize: 15,
                        fontWeight: 600,
                        borderRadius: 6,
                        border: "1px solid var(--border)",
                        color: "var(--blue-dark)",
                        background: "#fff",
                        minWidth: 340,
                    }}
                >
                    {MODE_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                            {opt.label}
                        </option>
                    ))}
                </select>
            </div>

            {modeTab === "mode1" && <AutoSolveMode />}
            {modeTab === "mode2" && <ManualInputMode />}
            {modeTab === "mode3" && <InteractiveHelpMode />}
            {modeTab === "mode4" && <InputHintsMode />}
        </div>
    );
}
