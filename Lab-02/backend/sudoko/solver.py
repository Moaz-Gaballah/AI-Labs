from collections import deque
class SudokoSolver:

    _variables = [(i,j) for i in range(9) for j in range(9)]
    _domain_values = set({1, 2, 3, 4, 5, 6, 7, 8, 9})
    _domain = {v: set(_domain_values) for v in _variables}
    _assigned = set()
    
    def __init__(self) -> None:
        pass


    @staticmethod
    def is_valid_arc( row1, col1, row2, col2, value1, value2):
        start_row1 = row1//3 * 3 
        start_col1 = col1//3 *3

        start_row2 = row2//3 * 3 
        start_col2 = col2//3 *3

        if (row1 == row2 or col1 == col2 
        or (start_row1 == start_row2 and start_col1 == start_col2)):

            return True if value1 != value2 else False
        
        return True

    @staticmethod
    def neighbour(row, col):
        neighbours = set()

        for i in range(9):
            neighbours.add((i, col))
            neighbours.add((row, i))

        start_row = row//3 * 3 
        start_col = col//3 *3

        for i in range(start_row, start_row+3):
            for j in range(start_col, start_col +3):
                neighbours.add((i, j))

        neighbours.remove((row, col))
        return neighbours
        

    def revise(self, row1, col1, row2, col2):
        revised = False

        for value1 in set(self._domain[(row1, col1)]):
            found = False
            for value2 in self._domain[(row2, col2)]:
                if(self.is_valid_arc(row1, col1, row2, col2, value1, value2)):
                    found = True
                    break

            if(not found):
                self._domain[(row1, col1)].remove(value1)
                revised = True

        return revised


    def arc(self, queue=None):
        if queue is None:
            queue = deque((key, neigh) for key in self._domain for neigh in self.neighbour(*key))


        while queue:
            (r1, c1), (r2, c2) = queue.popleft()

            if self.revise(r1, c1, r2, c2):
                if(len(self._domain[(r1, c1)]) == 0):
                    return False
                for neigh in self.neighbour(r1, c1):
                    if neigh != (r2, c2):
                        queue.append((neigh, (r1, c1)))

        return True

    def select_var(self):

        for i,j in self._variables:
            if (i, j) not in self._assigned:
                return i,j

        return 0,0

    def variables_setup(self, board):
        for i in range(9):
            for j in range(9):
                if board[i][j] != 0:
                    self._domain[(i, j)] = set({board[i][j]})
                    self._variables.remove((i,j))
                    self._assigned.add((i, j))

    def _solve(self, board) -> list[list[int]] | None:

        if not self.arc():
            return None

        if len(self._assigned) == 81:
            return board

        i, j = self.select_var()

        backup = {key : set(val) for key, val in self._domain.items()}

        for value in backup[(i,j)]:
            self._assigned.add((i,j))
            queue = deque((neigh, (i, j)) for neigh in self.neighbour(i, j))
            self._domain[(i, j)] = set({value})
            board[i][j] = value

            if self.arc(queue):
                result = self.solve(board)

                if(result):
                    return result

            board[i][j] = 0
            self._domain = {key : set(val) for key, val in backup.items()}
            self._assigned.remove((i, j))

        return None

    def solve(self, board):
        self.variables_setup(board)
        self._solve(board)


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
