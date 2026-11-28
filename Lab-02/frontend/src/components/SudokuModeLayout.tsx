import type { ReactNode } from "react";

interface SudokuModeLayoutProps {
    controls: ReactNode;
    board: ReactNode;
}

/**
 * Shared layout for every Sudoku mode screen: a fixed-width controls
 * column on the left (difficulty picker, action buttons, notices), with
 * the board centered in the remaining space to its right.
 */
export default function SudokuModeLayout({ controls, board }: SudokuModeLayoutProps) {
    return (
        <div style={{ display: "flex", gap: 36, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ width: 260, flexShrink: 0, display: "flex", flexDirection: "column", gap: 14 }}>
                {controls}
            </div>
            <div style={{ flex: "1 1 360px", display: "flex", justifyContent: "center" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>{board}</div>
            </div>
        </div>
    );
}
