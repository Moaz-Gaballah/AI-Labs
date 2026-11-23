export type Tab = "connect4" | "part-b";

interface HeaderProps {
  active: Tab;
  onChange: (tab: Tab) => void;
}

const tabs: { id: Tab; label: string }[] = [
  { id: "connect4", label: "Connect 4" },
  { id: "part-b", label: "Part B" },
];

export default function Header({ active, onChange }: HeaderProps) {
  return (
    <header
      style={{
        background: "var(--blue)",
        color: "#fff",
        padding: "0 24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        height: 62,
        flexShrink: 0,
      }}
    >
      <div style={{ fontWeight: 700, fontSize: 19, letterSpacing: 0.3 }}>AI Lab 2 &mdash; Adversarial Search</div>
      <nav style={{ display: "flex", gap: 4 }}>
        {tabs.map((tab) => {
          const isActive = tab.id === active;
          return (
            <button
              key={tab.id}
              onClick={() => onChange(tab.id)}
              style={{
                background: isActive ? "#fff" : "transparent",
                color: isActive ? "var(--blue-dark)" : "#fff",
                border: "1px solid rgba(255,255,255,0.6)",
                borderRadius: 6,
                padding: "7px 18px",
                fontSize: 16,
                fontWeight: 600,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
