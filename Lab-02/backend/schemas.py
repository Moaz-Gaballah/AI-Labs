from pydantic import BaseModel, Field
from typing import Literal

class StartGame(BaseModel):
    max_depth: int
    computer_turn: Literal[0, 1]
    starting_turn: Literal[0, 1]

    model_config = {"strict": True}

class PlayerMove(BaseModel):
    col: int = Field(..., ge=0, le=6)
