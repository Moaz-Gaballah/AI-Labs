from fastapi import APIRouter, HTTPException
from connect_four import Game, MinimaxOpponent
from schemas import StartGame, PlayerMove

router = APIRouter()
opp = MinimaxOpponent()


class GameSession:
    def __init__(self) -> None:
        self.board: Game | None = None


session = GameSession()


@router.post("/api/game/new")
def start_new_game(cfg: StartGame):
    session.board.start(cfg.max_depth, cfg.computer_turn)

    # TODO: if computer starts first, compute & apply computer's opening move here
    return {"status": "started"}


@router.post("/api/game/move")
def computer_move(player_move: PlayerMove):
    if session.board is None:
        raise HTTPException(status_code=400, detail="Game not started")

    session.board = session.board.result(player_move.col)

    return {"status": "ok"}
