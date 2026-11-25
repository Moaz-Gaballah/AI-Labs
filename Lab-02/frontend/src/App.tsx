import { useState } from "react";
import Header, { type Tab } from "./components/Header";
import ConnectFourPage from "./pages/ConnectFourPage";
import Sudoko from "./pages/Sudoko.tsx";

function App() {
  const [tab, setTab] = useState<Tab>("sudoko");

  return (
    <>
      <Header active={tab} onChange={setTab} />
      <main style={{ flex: 1, background: "var(--bg)" }}>
        {tab === "connect4" ? <ConnectFourPage /> : <Sudoko />}
      </main>
    </>
  );
}

export default App;
