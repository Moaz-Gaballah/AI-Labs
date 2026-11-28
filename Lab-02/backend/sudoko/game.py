from .solver import SudokoSolver
import random


class Sudoko:

    _level = {
        "easy": 2,
        "medium": 4,
        "hard": 6
    }

    def __init__(self) -> None:
        self.board = [[0] * 9  for _ in range(9)]
        self.main_frame_row = [set() for _ in range(9)]
        self.main_frame_col = [set() for _ in range(9)]

    def _rebuild_frames(self) -> None:
        """Rebuild row and column tracking sets from the current board"""
        self.main_frame_row = [set() for _ in range(9)]
        self.main_frame_col = [set() for _ in range(9)]

        for r in range(9):
            for c in range(9):
                val = self.board[r][c]

                if val != 0:
                    self.main_frame_row[r].add(val)
                    self.main_frame_col[c].add(val)

    def generate_puzzle(self, difficulty: str) -> list[list[int]]:
        """
        Generate a solvable 9x9 Sudoku puzzle by filling a valid solved grid,
        then clearing `level` cells per 3x3 box based on `difficulty`.
        """
        key = difficulty.lower() if isinstance(difficulty, str) else difficulty

        if key not in self._level:
            raise ValueError("Enter a valid difficulty")

        empty_per_box = self._level[key]

        # Build a varied valid grid: seed diagonal 3x3 boxes (independent) then solve
        grid = [[0] * 9 for _ in range(9)]
        digits = list(range(1, 10))

        for box_start in (0, 3, 6):
            nums = digits[:]
            random.shuffle(nums)

            idx = 0

            for r in range(box_start, box_start + 3):
                for c in range(box_start, box_start + 3):
                    grid[r][c] = nums[idx]
                    idx += 1

        # Randomize candidate exploration order in solver for fresh boards each run
        solver = SudokoSolver()
        original_select_var = solver.select_var

        def shuffled_select_var():
            selected = original_select_var()

            if selected is not None:
                r, c = selected
                domain_list = list(solver._domain[(r, c)])

                random.shuffle(domain_list)
                solver._domain[(r, c)] = set(domain_list)

            return selected

        solver.select_var = shuffled_select_var
        solved = solver.solve([row[:] for row in grid])

        if solved is None:
            solved = SudokoSolver().solve([[0] * 9 for _ in range(9)])

            if solved is None:
                raise RuntimeError("Failed to generate a valid solved Sudoku board.")

        puzzle = [row[:] for row in solved]

        for box_r in range(0, 9, 3):
            for box_c in range(0, 9, 3):
                cells = [
                    (r, c)
                    for r in range(box_r, box_r + 3)
                    for c in range(box_c, box_c + 3)
                ]

                to_clear = random.sample(cells, k=empty_per_box)

                for r, c in to_clear:
                    puzzle[r][c] = 0

        self.board = [row[:] for row in puzzle]
        self._rebuild_frames()

        return self.to_matrix()

    def load_board(self, board: list[list[int]]) -> tuple[int, int] | None:
        """
        check the validity of the board loaded from the user and return the 
        index of the error or if it's unsolvable return 9,9
        """
        self.board = board
        self.main_frame_row = [set() for _ in range(9)]
        self.main_frame_col = [set() for _ in range(9)]

        for i in range(9):
            for j in range(9):
                value = board[i][j]

                if value == 0:
                    continue
                
                if self.is_valid_placement(i, j, value):
                    self.main_frame_row[i].add(value)
                    self.main_frame_col[j].add(value)
                else:
                    return i, j

        if not self.is_solvable():
            return 9, 9

        return None

    def is_valid_placement(self, row: int, col: int, value: int) -> bool:
        """
        It checks if the input of this value on this cell valid or not.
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
