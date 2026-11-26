from .solver import SudokoSolver
class Sudoko:

    _level = {
        "easy": 1,
        "medium": 2,
        "hard": 3
    }

    def __init__(self) -> None:
        self.board = [[0] * 9  for _ in range(9)]
        self.main_frame_row = [set() for _ in range(9)]
        self.main_frame_col = [set() for _ in range(9)]

    def generate_puzzle(self, difficulty: str) -> list[list[int]]:
        if difficulty not in self._level:
            raise ValueError("Enter a valid difficulty")

        level = self._level[difficulty] * 2  #number of empty cells in each box(3 * 3)  



    def load_board(self, board: list[list[int]]) -> None:
        pass

    def is_valid_placement(self, row: int, col: int, value: int) -> bool:
        """
        It checks if the input of this vlaue on this cell valid or not.
        It checks if its row has a duplicate or its column, or the box it
        belongs to 
        """
        if value in self.main_frame_row[row] or value in self.main_frame_col[col]:
            return False

        start_row = (row // 3) * 3     #start of row index of its box
        start_col = (col // 3) * 3     #start of col index of its box

        for i in range(start_row, start_row+3):
            if i == row:
                continue
            for j in range(start_col, start_col + 3):
                if j == col:
                    continue

                if self.board[i][j] == value:
                    return False

        return True



    def is_solvable(self) -> bool:
        solver = SudokoSolver()

        new_board = solver.solve([row[:] for row in self.board])

        if new_board is not None:
            return True
        return False
            

    def to_matrix(self) -> list[list[int]]:

        return [row[:] for row in self.board]