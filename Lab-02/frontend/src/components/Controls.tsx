interface ControlsProps {
  maxDepth: number;
  onMaxDepthChange: (v: number) => void;
  computerFirst: boolean;
  onComputerFirstChange: (v: boolean) => void;
  onReset: () => void;
  busy: boolean;
}

export default function Controls({
  maxDepth,
  onMaxDepthChange,
  computerFirst,
  onComputerFirstChange,
  onReset,
  busy,
}: ControlsProps) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 16,
        padding: "12px 16px",
        background: "var(--blue-light)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        marginBottom: 16,
      }}
    >
      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14 }}>
        Depth limit (K)
        <input
          type="number"
          min={1}
          max={12}
          value={maxDepth}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === "") {
              // Let the user clear the field while typing without
              // immediately snapping it back -- it's validated/clamped on
              // blur and before every request instead.
              onMaxDepthChange(NaN);
              return;
            }
            const parsed = Number(raw);
            if (Number.isFinite(parsed)) onMaxDepthChange(parsed);
          }}
          onBlur={() => {
            const clamped = Math.min(12, Math.max(1, Number.isFinite(maxDepth) ? Math.round(maxDepth) : 4));
            if (clamped !== maxDepth) onMaxDepthChange(clamped);
          }}
          style={{ width: 56, padding: "4px 6px", border: "1px solid var(--border)", borderRadius: 4 }}
        />
      </label>

      <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14 }}>
        <input
          type="checkbox"
          checked={computerFirst}
          onChange={(e) => onComputerFirstChange(e.target.checked)}
        />
        Computer plays first
      </label>

      <button
        onClick={onReset}
        disabled={busy}
        style={{
          background: "var(--blue)",
          color: "#fff",
          border: "none",
          borderRadius: 6,
          padding: "8px 18px",
          fontSize: 14,
          fontWeight: 600,
          opacity: busy ? 0.6 : 1,
        }}
      >
        {busy ? "Thinking..." : "Reset game"}
      </button>
    </div>
  );
}
