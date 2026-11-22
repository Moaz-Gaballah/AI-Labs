import { useState } from "react";
import Header, { type Tab } from "./components/Header";
import ConnectFourPage from "./pages/ConnectFourPage";
import PartB from "./pages/PartB";

function App() {
  const [tab, setTab] = useState<Tab>("connect4");

  return (
    <>
      <Header active={tab} onChange={setTab} />
      <main style={{ flex: 1, background: "var(--bg)" }}>
        {tab === "connect4" ? <ConnectFourPage /> : <PartB />}
      </main>
    </>
  );
}

export default App;
