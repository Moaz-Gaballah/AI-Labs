from enum import Enum
from pydantic import BaseModel, Field

from typing import Optional, List
from puzzle_solver import HeuristicType


class AlgorithmType(str, Enum):
    """
    Represents the allowed search algorithms supported by our puzzle solver.
    """
    BFS = "BFS"
    DFS = "DFS"
    IDS = "IDS"
    ASTAR = "ASTAR"


class SolveRequest(BaseModel):
    """
    Defines the incoming request payload structure required by the solver endpoint.

    :attr board_string (str): a string representation of the initial set up of the board.
    :attr algorithm (AlgorithmType): the chosen search algorithm by the user on the frontend.
    """
    board: List[List[int]] = Field(..., description="Board a 2d array")
    algorithm: AlgorithmType = Field(..., description="Algorithm to run: BFS, DFS, IDS, ASTAR")
    heuristic: Optional[HeuristicType] = Field(
        default=None, description="Required when algorithm is ASTAR; ignored otherwise"
    )


class Stats(BaseModel):
    nodes_expanded: int
    time_ms: float
    peak_memory_mb: float
    final_memory: float
    path_length: int


class SolveResponse(BaseModel):
    """
    Defines the structured response of the puzzle solver to the frontend.

    :attr moves (list[list[list[int]]]): the ordered sequence of board
        states from the initial board to the goal board, inclusive —
        moves[0] is the initial board, moves[-1] is the goal board.
    """
    moves: List[List[List[int]]] = Field(
        ...,
        description="Ordered sequence of board states from the initial board to the goal board, inclusive"
    )
    stats: Stats

class SolveError(BaseModel):
    detail: str
