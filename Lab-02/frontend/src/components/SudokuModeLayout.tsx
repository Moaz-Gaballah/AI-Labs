import type { ReactNode } from "react";

interface SudokuModeLayoutProps {
    controls: ReactNode;
    board: ReactNode;
    sidePanel?: ReactNode;
}

/**
 * Shared layout for every Sudoku mode screen: a fixed-width controls
 * column on the left (difficulty picker, action buttons, notices), the
 * board in the center, and an optional side panel on the right (e.g. the
 * search tree for the animated solve modes).
 */
export default function SudokuModeLayout({ controls, board, sidePanel }: SudokuModeLayoutProps) {
    return (
        <div style={{ display: "flex", gap: 36, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ width: 280, flexShrink: 0, display: "flex", flexDirection: "column", gap: 14 }}>
                {controls}
            </div>
            <div style={{ flex: "1 1 360px", display: "flex", justifyContent: "center" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>{board}</div>
            </div>
            {sidePanel && (
                <div style={{ width: 340, flexShrink: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                    {sidePanel}
                </div>
            )}
        </div>
    );
}
