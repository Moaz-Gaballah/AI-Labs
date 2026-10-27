# AI Lab Workspace - 8-Puzzle Solver

This repository contains a modular, full-stack application designed for AI algorithm labs. It implements an **8-Puzzle Solver** powered by search algorithms (like BFS, DFS, IDS, and A*) on a FastAPI backend, paired with a modern standalone Angular frontend featuring smooth component layouts and move-based animation loops.

---

## Repository Structure

```text
.
├── backend/                  # FastAPI Backend Workspace
│   ├── api_routes.py         # API router endpoints (/api/puzzle/solve)
│   ├── main.py               # Application entry point
│   ├── move_parser.py        # Translates state shifts into movement tokens (UP, DOWN, etc.)
│   ├── puzzle_solver.py      # Core search graph logic (BFS, IDS, DLS, etc.)
│   ├── schemas.py            # Pydantic validation models and Enums
│   └── test.py               # Algorithm verification and test scripts
├── frontend/                 # Angular Frontend Workspace (Standalone Architecture)
│   ├── src/
│   │   ├── app/
│   │   │   ├── labs/puzzle-8/ # 8-Puzzle components, services, and models
│   │   │   ├── layout/       # Reusable lab-layout shell components
│   │   │   └── shared/       # Global theme styles
│   │   └── styles.css        # Global viewport resets and dark-mode themes
│   ├── package.json          # Node dependencies
│   └── angular.json          # Angular workspace configurations
└── Makefile                  # Unified task automation script

```

---

## Makefile Targets Reference & Cross-Compatibility

The `Makefile` supports flexible package managers so team members can use **`uv` vs `pip`** for Python, and **`npm` vs `pnpm` vs `yarn`** for the frontend.

| Command | Description | Default Usage | Cross-Compatibility Example |
| :--- | :--- | :--- | :--- |
| `make help` | Displays all available commands | `make` | — |
| `make install` | Installs backend and frontend dependencies | `make install` | `make install PM=pnpm PY=pip` |
| `make backend` | Starts the FastAPI backend on port `8000` | `make backend` | `make backend PY=pip` |
| `make frontend` | Starts the Angular frontend on port `4200` | `make frontend` | `make frontend PM=pnpm` |
| `make dev` | Runs backend and frontend concurrently | `make dev` | `make dev PM=yarn PY=pip` |
| `make test` | Executes backend algorithm tests | `make test` | `make test PY=pip` |

### Customizing Package Managers
If you prefer using **pnpm** instead of npm, or standard **pip** instead of uv, simply pass the variable parameters into the make command:

* **Using pnpm + uv:**
  ```bash
  make install PM=pnpm
  make dev PM=pnpm
  ```

* **Using standard pip + npm:**
```bash
make install PY=pip
make dev PY=pip

```

---

## How to Get Started

### Prerequisites

Make sure your system has the following installed:

* **Python 3.11+** & **uv** (for fast Python package management)
* **Node.js (LTS)** & **npm** (for Angular development)
* **Make** (standard utility on Linux/macOS, or via WSL/Git Bash on Windows)


### Run the Application

You can run the full stack concurrently using the development target:

```bash
make dev

```

* If you prefer alternative managers(other than pnpm for javascript and uv for python), feel free to refer to the Makefile targets reference.

* **UI:** Open [http://localhost:4200](http://localhost:4200) in your browser.
