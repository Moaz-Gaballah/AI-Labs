from fastapi import APIRouter, HTTPException

from connect_four import Game, MinimaxOpponent
from schemas import GameStateResponse, PlayerMoveRequest, StartGameRequest

router = APIRouter(prefix="/api/game", tags=["connect4"])

# Single in-memory session: this is a college-assignment MVP (one board at a
# time), not a multi-user production service.
opp = MinimaxOpponent()


class GameSession:
    def __init__(self) -> None:
        self.game: Game | None = None
        self.last_tree: dict | None = None
        self.last_favored_path: list[int] | None = None
        self.last_column_scores: dict[int, float] | None = None
        self.last_human_move: int | None = None
        self.last_computer_move: int | None = None
        # One entry per computer turn this game, so the UI can navigate
        # back through every search the computer has run so far, not just
        # the latest one.
        self.tree_history: list[dict] = []


session = GameSession()


def _require_game() -> Game:
    if session.game is None:
        raise HTTPException(status_code=400, detail="Game not started. Call /api/game/new first.")
    return session.game


def _column_scores_from_tree() -> dict[int, float]:
    """Reads the root's children out of the just-produced search tree and
    maps each column choice to the score the search assigned it -- this is
    what the UI shows as 'board value after applying the heuristic' per
    column."""
    scores: dict[int, float] = {}

    if not opp.tree or 0 not in opp.tree:
        return scores

    for child_id in opp.tree[0]["children"]:
        child = opp.tree[child_id]
        if child["action"] is not None and child["score"] is not None:
            scores[child["action"]] = child["score"]

    return scores


def _run_computer_turn(game: Game) -> Game:
    """Runs the minimax/alpha-beta search for the computer's move, applies
    it, stores the tree + favored path + column scores for the API/UI
    (including into the per-turn history), and (via
    MinimaxOpponent.alpha_beta_search) prints the tree to the console."""
    action, favored_path = opp.alpha_beta_search(game)

    session.last_tree = opp.tree
    session.last_favored_path = favored_path
    session.last_column_scores = _column_scores_from_tree()

    if action is None:
        # No legal moves (board already full) -- nothing to apply.
        return game

    session.last_computer_move = action
    session.tree_history.append(
        {
            "tree": session.last_tree,
            "favored_path": session.last_favored_path,
            "column_scores": session.last_column_scores,
            "computer_move": action,
        }
    )

    return game.result(action)


def _build_state(*, include_tree: bool) -> GameStateResponse:
    game = _require_game()

    winner = game.winner() if game.terminal() else None

    return GameStateResponse(
        board=game.to_matrix(),
        turn=game.turn,
        is_computer_turn=(game.turn == game.computer_turn),
        computer_turn=game.computer_turn,
        max_depth=game.max_depth,
        terminal=game.terminal(),
        winner=winner,
        fours_p1=Game.count_connected_fours(game.player_1),
        fours_p2=Game.count_connected_fours(game.player_2),
        last_human_move=session.last_human_move,
        last_computer_move=session.last_computer_move,
        search_count=len(session.tree_history),
        tree=session.last_tree if include_tree else None,
        favored_path=session.last_favored_path if include_tree else None,
        column_scores=session.last_column_scores if include_tree else None,
    )


@router.post("/new", response_model=GameStateResponse)
def start_new_game(cfg: StartGameRequest):
    session.game = Game(computer_turn=cfg.computer_turn, K=cfg.max_depth)
    session.last_tree = None
    session.last_favored_path = None
    session.last_column_scores = None
    session.last_human_move = None
    session.last_computer_move = None
    session.tree_history = []

    include_tree = False

    # Player 1 always moves first (see Game.turn). If the computer is
    # player 1, it needs to make the opening move itself.
    if session.game.computer_turn == 0:
        session.game = _run_computer_turn(session.game)
        include_tree = True

    return _build_state(include_tree=include_tree)


@router.post("/move", response_model=GameStateResponse)
def play_human_move(move: PlayerMoveRequest):
    """Applies ONLY the human's move. The computer's reply is a separate
    call (/computer-move) so the frontend can show the human move landing
    and the computer "thinking" as two distinct, visible steps instead of
    one opaque round trip."""
    game = _require_game()

    if game.terminal():
        raise HTTPException(status_code=400, detail="Game is already over.")

    if game.turn == game.computer_turn:
        raise HTTPException(status_code=400, detail="It's the computer's turn, not yours.")

    if move.col not in game.actions():
        raise HTTPException(status_code=400, detail=f"Column {move.col} is full or invalid.")

    session.last_human_move = move.col
    session.last_computer_move = None
    session.game = game.result(move.col)

    return _build_state(include_tree=False)


@router.post("/computer-move", response_model=GameStateResponse)
def play_computer_move():
    """Runs the computer's search + move. Call this right after /move
    (when the game isn't already over) to get the computer's reply."""
    game = _require_game()

    if game.terminal():
        raise HTTPException(status_code=400, detail="Game is already over.")

    if game.turn != game.computer_turn:
        raise HTTPException(status_code=400, detail="It's not the computer's turn.")

    session.game = _run_computer_turn(game)

    return _build_state(include_tree=True)


@router.get("/state", response_model=GameStateResponse)
def get_state():
    return _build_state(include_tree=session.last_tree is not None)


@router.get("/tree/{step}")
def get_tree_step(step: int):
    """Returns the minimax tree for an earlier computer turn this game (0 =
    the computer's first move), so the UI can step back through every
    search that has run so far, not just the latest one."""
    if not session.tree_history:
        raise HTTPException(status_code=400, detail="No searches have run yet.")

    if step < 0 or step >= len(session.tree_history):
        raise HTTPException(
            status_code=404,
            detail=f"Step {step} out of range (0..{len(session.tree_history) - 1}).",
        )

    entry = session.tree_history[step]

    return {
        "step": step,
        "total": len(session.tree_history),
        "tree": entry["tree"],
        "favored_path": entry["favored_path"],
        "column_scores": entry["column_scores"],
        "computer_move": entry["computer_move"],
    }
