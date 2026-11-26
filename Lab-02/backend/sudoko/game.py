
class Sudoko:

    def __init__(self) -> None:
        pass

    def generate_puzzle(self, difficulty: str) -> list[list[int]]:
        pass

    def load_board(self, board: list[list[int]]) -> None:
        pass

    def is_valid_placement(self, row: int, col: int, value: int) -> bool:
        pass

    def is_solvable(self) -> bool:
        pass

    def to_matrix(self) -> list[list[int]]:
        pass
