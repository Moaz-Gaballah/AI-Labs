# Introduction to AI Labs

Coursework for the Introduction to Artificial Intelligence labs. The repository is organized by lab: the first two labs contain interactive applications for search and constraint/game-solving algorithms, while the third lab contains data science and machine learning notebooks.

## Repository layout

```text
.
├── Lab-01/
│   ├── backend/
│   │   ├── puzzle_solver.py      # BFS, DFS, IDS and A* search
│   │   ├── move_parser.py        # Reconstructs the solution route
│   │   ├── schemas.py            # Validated API models and algorithm choices
│   │   ├── api_routes.py         # /lab01/solve endpoint
│   │   └── main.py               # FastAPI app and /health endpoint
│   ├── frontend/                 # Angular app (src/app, routes, global styles)
│   ├── Intro_to_AI_Lab_1.pdf     # Lab handout
│   ├── Makefile                  # Lab 1 development commands
│   └── README.md                 # Lab-specific notes
├── Lab-02/
│   ├── backend/
│   │   ├── connect_four/         # Connect Four game and minimax opponent
│   │   ├── sudoko/               # Sudoku game and constraint solver
│   │   ├── api_routes.py         # Connect Four API routes
│   │   ├── sudoku_routes.py      # Sudoku API routes
│   │   ├── schemas.py            # Connect Four request/response models
│   │   ├── sudoku_schemas.py     # Sudoku request/response models
│   │   └── main.py               # FastAPI app and /health endpoint
│   ├── frontend/
│   │   ├── src/pages/            # Connect Four and Sudoku pages
│   │   ├── src/components/       # Boards, controls, inspectors and tree views
│   │   └── src/api.ts            # Backend API client
│   ├── docs/game_board.md        # Game board documentation
│   ├── board.json                # Board data/configuration
│   ├── *_report.pdf              # Submitted lab reports
│   ├── Makefile                  # Lab 2 development commands
│   └── README.md                 # Lab-specific notes
├── Lab-03/
│   ├── datasets/
│   │   ├── housing_prices/       # California housing dataset
│   │   └── music_genre/          # Music feature dataset
│   ├── housing_prices.ipynb      # Housing data exploration/modeling
│   ├── music_genre.ipynb         # Music genre classification
│   ├── neural_network_classifier.ipynb
│   └── *_report.pdf              # Submitted lab reports
├── Makefile                      # Top-level command shortcuts
├── pyproject.toml                # Shared Python project dependencies
└── uv.lock                       # Locked Python dependency versions
```

## What each lab covers

- **Lab 1 — 8-puzzle search:** submit a 3×3 board and choose breadth-first search (BFS), depth-first search (DFS), iterative deepening (IDS), or A*. A* accepts Manhattan or Euclidean distance as its heuristic. The API checks solvability and returns the board route plus search statistics such as expanded nodes, elapsed time, and path length. The Angular app provides the interactive interface.
- **Lab 2 — game search and constraint satisfaction:** the React/Vite app has Connect Four and Sudoku pages. Connect Four uses a minimax opponent with alpha-beta search and exposes the explored tree and favored path for inspection. Sudoku supports loading or generating a puzzle, requesting a hint, solving, and stepping through solver progress; its solver uses constraint domains, arc consistency, and backtracking. The API is in-memory and designed for a single active game/puzzle session.
- **Lab 3 — machine learning notebooks:** `housing_prices.ipynb` explores linear regression trained with batch and stochastic gradient descent, including L1 regularization. `music_genre.ipynb` compares genre classification and clustering approaches. `neural_network_classifier.ipynb` builds and evaluates a neural network for genre classification. The CSV inputs are in `Lab-03/datasets/`.

## Main components

### Lab 1 backend

`puzzle_solver.py` contains the search implementations, while `move_parser.py` turns the predecessor map produced by search into an ordered sequence of moves/states. `schemas.py` defines the accepted board, algorithm, optional heuristic, and response statistics. The FastAPI app is in `main.py`; its solve route is `POST /lab01/solve` and its health check is `GET /health`.

### Lab 2 backend and frontend

The Connect Four game model and opponent live in `backend/connect_four/`. The opponent evaluates possible moves with minimax/alpha-beta search, and the API keeps the most recent and historical search trees for the UI. The Sudoku implementation lives in the intentionally named `backend/sudoko/` package; its API routes handle board setup, hints, solving, individual steps, and arc-consistency traces. In `frontend/src/`, `pages/` assembles the two app modes and `components/` contains the interactive boards and visualizations.

### Lab 3 data

`datasets/housing_prices/California_Houses.csv` supplies the housing notebook. `datasets/music_genre/features_30_sec.csv` supplies the genre notebooks. The notebooks contain their own preprocessing, model fitting, and evaluation steps.

## Getting started

### Python notebooks and shared dependencies

The root `pyproject.toml` defines the Python environment used by the repository. With [uv](https://docs.astral.sh/uv/) installed:

```bash
uv sync
uv run jupyter lab
```

Open a notebook from `Lab-03/` in Jupyter. If a notebook cannot find its CSV, set the notebook server's working directory to `Lab-03/`, since the data files are stored in that directory tree.

### Lab 1 and Lab 2 applications

Each application has its own backend and frontend. Python services use FastAPI/Uvicorn; Lab 1's frontend is Angular and Lab 2's is React with Vite. Start the backend and frontend in separate terminals from their respective directories. Install frontend dependencies with the package manager you use (`npm` or `pnpm` lockfiles are present). The lab Makefiles also document lab-level commands.

For example, to start the Lab 2 backend with the root Python environment:

```bash
cd Lab-02/backend
uv run uvicorn main:app --reload --port 8000
```

In another terminal, start the frontend:

```bash
cd Lab-02/frontend
npm install
npm run dev
```

The Vite development server prints its local URL on startup (normally `http://localhost:5173`). For Lab 1, start the backend from `Lab-01/backend` with `uv run uvicorn main:app --reload --port 8000`, then start the Angular frontend:

```bash
cd Lab-01/frontend
npm install
npm start
```

The Angular development server normally uses `http://localhost:4200`. Both backends expose `GET /health`; FastAPI's interactive API documentation is available at `/docs` while the server is running.

### Contributers
- Moaz Gaballah
- Mohanad Sherif 
