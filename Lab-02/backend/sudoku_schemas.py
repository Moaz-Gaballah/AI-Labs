from typing import Literal, Optional

from pydantic import BaseModel, Field

Difficulty = Literal["easy", "medium", "hard"]
SudokuMode = Literal["auto", "manual"]


class NewPuzzleRequest(BaseModel):
    """Body for POST /api/sudoku/new (Mode 1: the agent generates its own puzzle)."""

    mode: SudokuMode = Field(default="auto", description="Always 'auto' for this endpoint.")
    difficulty: Difficulty = Field(default="medium", description="How many cells the generator should leave filled.")


class SubmitBoardRequest(BaseModel):
    """Body for POST /api/sudoku/manual (Mode 2: the user supplies the puzzle)."""

    board: list[list[int]] = Field(
        ..., description="9x9 grid, 0 = empty cell, 1-9 = a given digit.", min_length=9, max_length=9
    )


class SudokuStateResponse(BaseModel):
    """
    Full snapshot of the Sudoku session, returned after every mutating call.
    Mirrors the role `GameStateResponse` plays for Connect-4.
    """

    mode: Optional[SudokuMode] = None
    board: list[list[int]]
    solved: bool = False
    step_count: int = 0             # number of solver steps run so far (Mode 1 animation)

    # This flag tells the frontend whether a real result is behind this
    # response or just session bookkeeping.
    implemented: bool = False
    message: Optional[str] = None


class ArcTraceResponse(BaseModel):
    """Body for GET /api/sudoku/arc-trace."""

    trace: list[dict] = Field(default_factory=list)


class HintRequest(BaseModel):
    """Body for POST /api/sudoku/hint (Mode 2: the user is solving the board
    themselves and wants the agent to suggest one next move)."""

    board: list[list[int]] = Field(
        ..., description="9x9 grid as the user currently has it, 0 = empty cell.", min_length=9, max_length=9
    )


class HintResponse(BaseModel):
    """
    A single suggested move for the board the user is working on. Only
    `row`/`col`/`value`/`explanation` are filled in once hint generation is
    actually implemented; until then `implemented` is False and `message`
    carries the "not implemented yet" explanation.
    """

    implemented: bool = False
    message: Optional[str] = None

    row: Optional[int] = None
    col: Optional[int] = None

    value: Optional[int] = None
    explanation: Optional[str] = None
