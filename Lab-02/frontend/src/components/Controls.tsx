interface ControlsProps {
  maxDepth: number;
  onMaxDepthChange: (v: number) => void;
  computerFirst: boolean;
  onComputerFirstChange: (v: boolean) => void;
  onReset: () => void;
  busy: boolean;
  depthMax: number;
}

export default function Controls({
  maxDepth,
  onMaxDepthChange,
  computerFirst,
  onComputerFirstChange,
  onReset,
  busy,
  depthMax,
}: ControlsProps) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 18,
        padding: "14px 18px",
        background: "var(--blue-light)",
        border: "1px solid var(--border)",
        borderRadius: 8,
        marginBottom: 16,
      }}
    >
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
        Depth limit (K)
        <input
          type="number"
          min={1}
          max={depthMax}
          value={Number.isFinite(maxDepth) ? maxDepth : ""}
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
            const clamped = Math.min(depthMax, Math.max(1, Number.isFinite(maxDepth) ? Math.round(maxDepth) : 4));
            if (clamped !== maxDepth) onMaxDepthChange(clamped);
          }}
          style={{ width: 64, padding: "6px 8px", fontSize: 16, border: "1px solid var(--border)", borderRadius: 4 }}
        />
      </label>

      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 16 }}>
        <input
          type="checkbox"
          checked={computerFirst}
          onChange={(e) => onComputerFirstChange(e.target.checked)}
          style={{ width: 16, height: 16 }}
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
          padding: "9px 20px",
          fontSize: 16,
          fontWeight: 600,
          opacity: busy ? 0.6 : 1,
        }}
      >
        {busy ? "Please wait..." : "Reset game"}
      </button>
    </div>
  );
}
