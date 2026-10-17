Board = list[list[int]]
BoardTuple = tuple[tuple[int, ...], ...]


def reconstruct_path(path: dict[BoardTuple, BoardTuple | None], goal_state: Board) -> list[Board]:
    """
    :param path: the predecessor map returned as the first element of
        PuzzleSolver.bfs/dfs/ids/a_star.
    :param goal_state: the solved board (PuzzleSolver()._GOAL).
    :return: ordered list of boards from the initial board to the goal
        board inclusive, each board as list[list[int]] — this is exactly
        SolveResponse.moves.
    :raises ValueError: if the goal board never shows up in `path`, which
        means the search didn't actually reach a solution.
    """
    goal_key: BoardTuple = tuple(tuple(row) for row in goal_state)

    if goal_key not in path:
        raise ValueError("Goal state is not present in the solver's path map — no solution to reconstruct.")

    reversed_states: list[BoardTuple] = []
    key: BoardTuple | None = goal_key

    while key is not None:
        reversed_states.append(key)
        key = path[key]

    ordered_states = list(reversed(reversed_states))

    return [[list(row) for row in state] for state in ordered_states]
