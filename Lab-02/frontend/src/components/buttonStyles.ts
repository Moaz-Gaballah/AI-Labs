// Small shared style helpers so the Sudoku mode screens (and anything
// else) don't each redefine the same blue/white button look.

export function primaryButtonStyle(disabled: boolean) {
  return {
    background: "var(--blue)",
    color: "#fff",
    border: "none",
    borderRadius: 6,
    padding: "9px 18px",
    fontSize: 15,
    fontWeight: 600,
    opacity: disabled ? 0.6 : 1,
  } as const;
}

export function secondaryButtonStyle(disabled: boolean) {
  return {
    background: "#fff",
    color: "var(--blue-dark)",
    border: "1px solid var(--border)",
    borderRadius: 6,
    padding: "9px 18px",
    fontSize: 15,
    fontWeight: 600,
    opacity: disabled ? 0.6 : 1,
  } as const;
}

// An orange "heads up" box -- used for errors and the "not implemented
// yet" 501 messages.
export const noticeBoxStyle = {
  color: "#9a4b00",
  background: "#fff3e0",
  padding: "10px 14px",
  borderRadius: 6,
  fontSize: 14,
} as const;

// A blue "here's a hint" box, matching the board's highlight color.
export const hintBoxStyle = {
  color: "var(--blue-dark)",
  background: "var(--blue-light)",
  padding: "10px 14px",
  borderRadius: 6,
  fontSize: 14,
  fontWeight: 600,
} as const;
