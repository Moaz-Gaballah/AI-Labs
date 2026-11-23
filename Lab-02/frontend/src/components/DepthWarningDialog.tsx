interface DepthWarningDialogProps {
  depth: number;
  onCancel: () => void;
  onContinue: () => void;
}

export default function DepthWarningDialog({ depth, onCancel, onContinue }: DepthWarningDialogProps) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(15,23,42,0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
      }}
    >
      <div
        style={{
          background: "#fff",
          borderRadius: 10,
          padding: 24,
          width: 380,
          boxShadow: "0 12px 32px rgba(15,23,42,0.3)",
        }}
      >
        <h3 style={{ margin: "0 0 10px", fontSize: 19 }}>Depth {depth} may be slow</h3>
        <p style={{ margin: "0 0 18px", fontSize: 16, color: "var(--muted)", lineHeight: 1.5 }}>
          A depth limit above 5 can make the search take a while and produce a very large
          tree, which may be slow to fully render in the browser. Continue anyway?
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button
            onClick={onCancel}
            style={{
              padding: "8px 16px",
              fontSize: 15,
              borderRadius: 6,
              border: "1px solid var(--border)",
              background: "#fff",
              color: "var(--text)",
            }}
          >
            Cancel
          </button>
          <button
            onClick={onContinue}
            style={{
              padding: "8px 16px",
              fontSize: 15,
              borderRadius: 6,
              border: "none",
              background: "var(--blue)",
              color: "#fff",
              fontWeight: 600,
            }}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
