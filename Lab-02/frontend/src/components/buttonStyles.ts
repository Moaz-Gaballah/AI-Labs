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
