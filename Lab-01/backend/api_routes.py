import time
import tracemalloc

from fastapi import APIRouter, HTTPException

from puzzle_solver import PuzzleSolver
from move_parser import reconstruct_path
from schemas import SolveRequest, SolveResponse, AlgorithmType, Stats

# Lab 1 router
router = APIRouter(prefix="/lab01")

_solver = PuzzleSolver()


def _run_algorithm(req: SolveRequest):
    """
    Dispatches the right algorithm method, reconstructs the ordered move
    sequence from its predecessor map, and normalizes the result.
    :param req: the request body with the board and type of algorithm.
    :return: the ordered list of board states from the initial board to
        the goal board, the number of nodes expanded, the elapsed time in
        ms, peak traced memory in MB, and final traced memory.
    """
    start = time.perf_counter()
    tracemalloc.start()

    if req.algorithm == AlgorithmType.BFS:
        path_map, nodes_expanded = _solver.bfs(req.board)
    elif req.algorithm == AlgorithmType.DFS:
        path_map, nodes_expanded = _solver.dfs(req.board)
    elif req.algorithm == AlgorithmType.IDS:
        path_map, nodes_expanded = _solver.ids(req.board)
    elif req.algorithm == AlgorithmType.ASTAR:
        if req.heuristic is None:
            raise HTTPException(
                status_code=400,
                detail="heuristic is required when algorithm is 'astar'",
            )
        # schemas.SolveRequest already types/validates heuristic as
        # HeuristicType, so it's ready to pass straight through.
        path_map, nodes_expanded = _solver.a_star(req.board, req.heuristic)
    else:
        raise HTTPException(status_code=400, detail=f"Unknown algorithm: {req.algorithm}")

    # path_map is a predecessor map (board -> parent board), not an
    # ordered route — this is the move parser's job.
    moves = reconstruct_path(path_map, _solver._GOAL)

    final_memory, peak_memory = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    elapsed_ms = (time.perf_counter() - start) * 1000
    peak_memory_mb = peak_memory / (1024 * 1024)

    return moves, nodes_expanded, elapsed_ms, peak_memory_mb, final_memory


@router.post("/solve", response_model=SolveResponse)
def solve(req: SolveRequest) -> SolveResponse:
    if not _solver.solvable(req.board):
        raise HTTPException(status_code=400, detail="This board configuration is not solvable.")

    moves, nodes_expanded, elapsed_ms, peak_memory_mb, final_memory = _run_algorithm(req)

    return SolveResponse(
        moves=moves,
        stats=Stats(
            nodes_expanded=nodes_expanded,
            time_ms=elapsed_ms,
            # the number of moves in the solution, not the number of
            # boards the search visited along the way.
            path_length=max(len(moves) - 1, 0),
            peak_memory_mb=peak_memory_mb,
            final_memory=final_memory,
        ),
    )
