import { useState } from "react";
import Header, { type Tab } from "./components/Header";
import ConnectFourPage from "./pages/ConnectFourPage";
import SudokuPage from "./pages/SudokuPage";

function App() {
  // Sudoku (Part B) is the main/default tab for the lab.
  const [tab, setTab] = useState<Tab>("sudoku");

  return (
    <>
      <Header active={tab} onChange={setTab} />
      <main style={{ flex: 1, background: "var(--bg)" }}>
        {tab === "sudoku" ? <SudokuPage /> : <ConnectFourPage />}
      </main>
    </>
  );
}

export default App;
