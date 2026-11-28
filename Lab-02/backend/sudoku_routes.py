from fastapi import APIRouter, HTTPException

import copy

from sudoko import Sudoko, SudokoSolver
from sudoku_schemas import (
    ArcTraceResponse,
    HintRequest,
    HintResponse,
    NewPuzzleRequest,
    SubmitBoardRequest,
    SudokuStateResponse,
)

router = APIRouter(prefix="/api/sudoku", tags=["sudoku"])

# Single in-memory session, same simplification as the Connect-4 API
# (one board at a time -- this is a college-assignment MVP, not a
# multi-user production service).
game = Sudoko()
solver = SudokoSolver()


class SudokuSession:
    def __init__(self) -> None:
        self.mode: str | None = None
        self.board: list[list[int]] = _empty_board()
        self.solved: bool = False
        self.step_count: int = 0


def _empty_board() -> list[list[int]]:
    return [[0] * 9 for _ in range(9)]


session = SudokuSession()

def _state(*, message: str | None = None, implemented: bool = True) -> SudokuStateResponse:
    return SudokuStateResponse(
        mode=session.mode,
        board=copy.deepcopy(session.board),

        solved=session.solved,
        step_count=session.step_count,

        implemented=implemented,
        message=message,
    )


@router.post("/new", response_model=SudokuStateResponse)
def new_puzzle(req: NewPuzzleRequest):
    """Mode 1 entry point: asks the (not-yet-implemented) generator for a
    fresh, randomly-filled, solvable puzzle via backtracking."""
    session.mode = "auto"
    session.solved = False
    session.step_count = 0
    session.board = game.generate_puzzle(req.difficulty)

    try:
        solver.variables_setup(copy.deepcopy(session.board))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return _state()


@router.post("/hint", response_model=HintResponse)
def get_hint(req: HintRequest):
    """Mode 2 entry point: the user is solving the board themselves (it's
    never pushed to the session board here -- only sent along with this
    one request); this asks the (not-yet-implemented) solver to suggest a
    single next move without filling in the rest for them."""
    try:
        suggestion = solver.hint(req.board)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return HintResponse(implemented=True, **suggestion)


@router.post("/manual", response_model=SudokuStateResponse)
def load_manual_board(req: SubmitBoardRequest):
    """Mode 2 entry point: loads a user-supplied board, to be validated and
    solved by the (not-yet-implemented) CSP solver."""
    session.mode = "manual"
    session.solved = False

    session.step_count = 0
    session.board = req.board

    try:
        game.load_board(req.board)
        solver.variables_setup(copy.deepcopy(session.board))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return _state()


@router.post("/solve", response_model=SudokuStateResponse)
def solve():
    """Runs the full CSP solve (arc consistency + backtracking) on the
    current session's board, for either mode."""
    if session.mode is None:
        raise HTTPException(status_code=400, detail="No puzzle loaded yet. Call /new or /manual first.")[cite: 1]

    solved_board = solver.solve(copy.deepcopy(session.board))
    if solved_board is None:
        session.solved = False
        return _state(message="No valid solution exists for the current board.")

    session.board = solved_board
    session.solved = True

    return _state()


@router.post("/step", response_model=SudokuStateResponse)
def step():
    """Advances the solve by a single arc-consistency revision / backtracking
    choice, for Mode 1's 'watch the agent think' animation."""
    if session.mode is None:
        raise HTTPException(status_code=400, detail="No puzzle loaded yet. Call /new or /manual first.")[cite: 1]

    try:
        step_result = solver.step()
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    session.board = step_result["board"]
    session.solved = step_result["solved"]

    session.step_count += 1

    event_action = step_result.get("event", {}).get("action")

    return _state(message=f"Step action: {event_action}" if event_action else None)


@router.get("/arc-trace", response_model=ArcTraceResponse)
def arc_trace():
    """Returns the recorded arc-consistency trace for the GUI's 'show arc
    consistency' view and the lab report."""
    return ArcTraceResponse(trace=solver.arc_consistency_trace())


@router.get("/state", response_model=SudokuStateResponse)
def get_state():
    return _state()


@router.post("/reset", response_model=SudokuStateResponse)
def reset():
    session.mode = None

    session.board = _empty_board()
    session.solved = False

    session.step_count = 0
    solver.variables_setup(copy.deepcopy(session.board))

    return _state()
