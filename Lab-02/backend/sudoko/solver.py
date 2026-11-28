import copy
from collections import deque


class SudokoSolver:
    DOMAIN_VALUES = {1, 2, 3, 4, 5, 6, 7, 8, 9}

    def __init__(self) -> None:
        self.__reset_solver()

    @staticmethod
    def is_valid_arc(value1, value2):
        return value1 != value2

    @staticmethod
    def neighbour(row, col):
        neighbours = set()

        for i in range(9):
            if i != row:
                neighbours.add((i, col))
            if i != col:
                neighbours.add((row, i))

        start_row = (row // 3) * 3
        start_col = (col // 3) * 3

        for i in range(start_row, start_row + 3):
            for j in range(start_col, start_col + 3):
                if (i, j) != (row, col):
                    neighbours.add((i, j))

        return neighbours

    def __reset_solver(self):
        """
        Resets the solver so a new board can be solved from scratch.
        """
        self._variables = [(i, j) for i in range(9) for j in range(9)]
        self._domain = {v: set(self.DOMAIN_VALUES) for v in self._variables}
        self._assigned = set()

    @staticmethod
    def _validate_board(board) -> None:
        if not isinstance(board, list) or len(board) != 9:
            raise ValueError("Board must be a 9x9 grid.")

        seen_rows = [set() for _ in range(9)]
        seen_cols = [set() for _ in range(9)]
        seen_boxes = [set() for _ in range(9)]

        for r in range(9):
            row = board[r]

            if not isinstance(row, list) or len(row) != 9:
                raise ValueError(f"Row {r} must be a list of length 9.")

            for c in range(9):
                val = row[c]
                if isinstance(val, bool) or not isinstance(val, int) or not (0 <= val <= 9):
                    raise ValueError(f"Invalid cell value at ({r}, {c}): {val!r}. Expected int 0..9.")

                if val != 0:
                    box_idx = (r // 3) * 3 + (c // 3)
                    if val in seen_rows[r] or val in seen_cols[c] or val in seen_boxes[box_idx]:
                        raise ValueError(f"Duplicate clue {val} conflicts at ({r}, {c}).")

                    seen_rows[r].add(val)
                    seen_cols[c].add(val)
                    seen_boxes[box_idx].add(val)

    def _is_solved(self) -> bool:
        """Return True if every cell's domain has been narrowed to a single value."""

        return all(len(domain) == 1 for domain in self._domain.values())

    def _sync_board_from_domains(self, board: list[list[int]]) -> list[list[int]]:
        """Write single-value domains back into the grid and return the updated board."""

        for (r, c), domain in self._domain.items():
            if len(domain) == 1:
                board[r][c] = next(iter(domain))

        return board

    def revise(self, row1, col1, row2, col2):
        revised = False

        for value1 in set(self._domain[(row1, col1)]):
            found = False
            for value2 in self._domain[(row2, col2)]:
                if self.is_valid_arc(value1, value2):
                    found = True
                    break

            if not found:
                self._domain[(row1, col1)].remove(value1)
                revised = True

        return revised

    def arc(self, queue=None):
        if queue is None:
            queue = deque(
                (key, neigh)
                for key in self._domain
                for neigh in self.neighbour(*key)
            )

        # Allows faster lookups instead an O(n), when checking if item in queue
        queued = set(queue)

        while queue:
            arc_pair = queue.popleft()
            queued.discard(arc_pair)

            (r1, c1), (r2, c2) = arc_pair

            if self.revise(r1, c1, r2, c2):
                if len(self._domain[(r1, c1)]) == 0:
                    return False

                for neigh in self.neighbour(r1, c1):
                    next_arc = (neigh, (r1, c1))

                    if next_arc not in queued:
                        queue.append(next_arc)
                        queued.add(next_arc)

        return True

    def select_var(self):
        """
        Selecting the variable based on the MCV (MRV) criteria.
        """
        least = 10
        var = None

        for key, domain in self._domain.items():
            if key in self._assigned or len(domain) <= 1:
                continue

            if len(domain) <= least:
                least = len(domain)
                var = key

        return var

    def variables_setup(self, board):
        """
        Resets internal state, validates the board, and initializes domains/assignments
        from given clues.
        """
        self.__reset_solver()
        self._validate_board(board)

        for i in range(9):
            for j in range(9):
                if board[i][j] != 0:
                    self._domain[(i, j)] = {board[i][j]}
                    self._variables.remove((i, j))
                    self._assigned.add((i, j))

    def _solve(self, board) -> list[list[int]] | None:
        if not self.arc():
            return None

        if self._is_solved():
            return self._sync_board_from_domains(board)

        selected = self.select_var()
        if selected is None:
            return None

        i, j = selected
        backup = copy.deepcopy(self._domain)

        for value in backup[(i, j)]:
            self._assigned.add((i, j))
            queue = deque((neigh, (i, j)) for neigh in self.neighbour(i, j))
            self._domain[(i, j)] = {value}
            board[i][j] = value

            if self.arc(queue):
                result = self._solve(board)
                if result:
                    return result

            board[i][j] = 0
            self._domain = copy.deepcopy(backup)
            self._assigned.remove((i, j))

        return None

    def solve(self, board):
        self.variables_setup(board)
        return self._solve(board)

    def step(self) -> dict:
        """
        Should advance the solution one step at a time instead of the whole game at once.
        Needs to keep a state for it across all calls.
        """
        pass

    def arc_consistency_trace(self) -> list[dict]:
        """
        Returns a recorded history of the algorithm actions, incorrect discoveries,
        backtracking, etc....
        """
        pass

    def hint(self, board: list[list[int]]) -> dict:
        """
        Suggests one next move instead of a full solve, without mutating or filling
         the session board. Ignore it, would be removed later.
        """
        pass
