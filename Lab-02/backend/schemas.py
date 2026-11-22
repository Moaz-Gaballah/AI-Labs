from typing import Literal, Optional

from pydantic import BaseModel, Field


class StartGameRequest(BaseModel):
    """Body for POST /api/game/new."""

    max_depth: int = Field(..., ge=1, le=12, description="Minimax depth cutoff K")
    computer_turn: Literal[0, 1] = Field(
        ..., description="Which player slot (0 or 1) the computer controls"
    )


class PlayerMoveRequest(BaseModel):
    """Body for POST /api/game/move."""

    col: int = Field(..., ge=0, le=6)


class GameStateResponse(BaseModel):
    """
    Full snapshot of the game returned after every mutating call, used by the
    frontend to render the board, the status bar, the per-column heuristic
    values and (when the computer just moved) the minimax tree.
    """

    board: list[list[int]]           # 6x7 grid, row 0 = top. 0 empty/1/2
    turn: int                        # whose turn it is now (0 or 1)
    is_computer_turn: bool
    computer_turn: int               # which slot (0/1) the computer plays as
    max_depth: int

    terminal: bool
    winner: Optional[int] = None     # 0, 1, -1 (tie) or None if not terminal
    fours_p1: int
    fours_p2: int

    last_human_move: Optional[int] = None
    last_computer_move: Optional[int] = None

    # Populated only right after the computer searched for a move.
    tree: Optional[dict] = None
    favored_path: Optional[list[int]] = None
    column_scores: Optional[dict[int, float]] = None
