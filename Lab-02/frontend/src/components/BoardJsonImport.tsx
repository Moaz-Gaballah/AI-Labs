import { useRef } from "react";
import { secondaryButtonStyle } from "./buttonStyles";

interface BoardJsonImportProps {
    onLoad: (board: number[][]) => void;
    onError: (message: string) => void;
    disabled?: boolean;
}

function isValidBoard(value: unknown): value is number[][] {
    if (!Array.isArray(value) || value.length !== 9) return false;
    return value.every(
        (row) =>
            Array.isArray(row) &&
            row.length === 9 &&
            row.every((cell) => Number.isInteger(cell) && cell >= 0 && cell <= 9),
    );
}

/**
 * Accepts a JSON file shaped like `{"board": [[...9 rows of 9 digits...]]}`
 * (0 = empty cell) -- matches the format a user would export/keep a puzzle
 * in -- and hands back a validated 9x9 number[][] via `onLoad`. Never
 * throws: a malformed file reports through `onError` instead.
 */
export default function BoardJsonImport({ onLoad, onError, disabled }: BoardJsonImportProps) {
    const inputRef = useRef<HTMLInputElement>(null);

    const handleFile = async (file: File) => {
        let parsed: unknown;
        try {
            const text = await file.text();
            parsed = JSON.parse(text);
        } catch {
            onError("Couldn't read that file as JSON.");
            return;
        }

        const board = Array.isArray(parsed) ? parsed : (parsed as { board?: unknown } | null)?.board;

        if (!isValidBoard(board)) {
            onError('That JSON doesn\'t look like a 9x9 Sudoku board (expected {"board": [[...9 rows of 9 digits 0-9...]]}).');
            return;
        }

        onLoad(board);
    };

    return (
        <div>
            <button type="button" disabled={disabled} onClick={() => inputRef.current?.click()} style={secondaryButtonStyle(!!disabled)}>
                Load from JSON file
            </button>
            <input
                ref={inputRef}
                type="file"
                accept="application/json,.json"
                style={{ display: "none" }}
                onChange={(e) => {
                    const file = e.target.files?.[0];
                    // Reset so picking the same file again still fires onChange.
                    e.target.value = "";
                    if (file) void handleFile(file);
                }}
            />
        </div>
    );
}
