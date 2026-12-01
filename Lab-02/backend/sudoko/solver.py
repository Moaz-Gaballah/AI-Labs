import copy
from collections import deque


class SudokoSolver:
    DOMAIN_VALUES = {1, 2, 3, 4, 5, 6, 7, 8, 9}

    def __init__(self) -> None:
        self.__reset_solver()

    @staticmethod
    def is_valid_arc(value1: int, value2: int) -> bool:
        return value1 != value2

    @staticmethod
    def neighbour(row: int, col: int) -> set[tuple[int, int]]:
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

    def __reset_solver(self) -> None:
        """Reset all internal solver, trace, and step-by-step execution state."""
        self._variables = [(i, j) for i in range(9) for j in range(9)]
        self._domain = {v: set(self.DOMAIN_VALUES) for v in self._variables}

        self._assigned: set[tuple[int, int]] = set()
        self._trace: list[dict] = []

        # Stateful micro-step execution state
        self._step_board: list[list[int]] | None = None
        self._step_queue: deque[tuple[tuple[int, int], tuple[int, int]]] = deque()

        self._step_queued: set[tuple[tuple[int, int], tuple[int, int]]] = set()
        self._step_stack: list[dict] = []

        self._step_done: bool = False
        self._step_solved: bool = False

    @staticmethod
    def _validate_board(board: list[list[int]]) -> None:
        """Validate that board is a 9x9 grid of ints in 0..9 with no conflicting clues."""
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

    def _domain_snapshot(self) -> list[list[list[int]]]:
        """Return a 9x9 grid of sorted remaining-candidate lists (JSON-friendly),
        used to embed a full domain snapshot in `branch`/`backtrack_branch`
        trace events -- this is what lets the frontend reconstruct exact
        state at any past branch point without having to replay every
        backtrack's silent domain restoration itself."""
        return [[sorted(self._domain[(r, c)]) for c in range(9)] for r in range(9)]

    def _is_solved(self) -> bool:
        """Return True if every cell's domain has been narrowed to a single value."""

        return all(len(domain) == 1 for domain in self._domain.values())

    def _sync_board_from_domains(self, board: list[list[int]]) -> list[list[int]]:
        """Write single-value domains back into the grid and return the updated board."""

        for (r, c), domain in self._domain.items():
            if len(domain) == 1:
                board[r][c] = next(iter(domain))

        return board

    def _record_trace(self, action: str, **details) -> dict:
        """Append a structured trace event for GUI inspection and viva reporting."""
        entry = {"step": len(self._trace) + 1, "action": action, **details}

        self._trace.append(entry)

        return entry

    def revise(self, row1: int, col1: int, row2: int, col2: int) -> bool:
        """Remove values from (row1, col1) that have no valid support in (row2, col2)."""
        revised = False
        removed_values = []

        for value1 in set(self._domain[(row1, col1)]):
            found = False
            for value2 in self._domain[(row2, col2)]:
                if self.is_valid_arc(value1, value2):
                    found = True
                    break

            if not found:
                self._domain[(row1, col1)].remove(value1)
                removed_values.append(value1)
                revised = True

        self._record_trace(
            "revise",
            arc=[[row1, col1], [row2, col2]],
            revised=revised,

            removed=sorted(removed_values),
            remaining_domain=sorted(self._domain[(row1, col1)]),
        )

        return revised

    def arc(self, queue=None) -> bool:
        """Run AC-3 propagation until the queue is empty or a domain becomes empty."""
        if queue is None:
            queue = deque(
                (key, neigh)
                for key in self._domain
                for neigh in self.neighbour(*key)
            )

        queued = set(queue)

        while queue:
            arc_pair = queue.popleft()
            queued.discard(arc_pair)
            (r1, c1), (r2, c2) = arc_pair

            if self.revise(r1, c1, r2, c2):
                if len(self._domain[(r1, c1)]) == 0:
                    self._record_trace("contradiction", cell=[r1, c1], arc=[[r1, c1], [r2, c2]])

                    return False

                for neigh in self.neighbour(r1, c1):
                    next_arc = (neigh, (r1, c1))

                    if next_arc not in queued:
                        queue.append(next_arc)
                        queued.add(next_arc)

        return True

    def select_var(self) -> tuple[int, int] | None:
        """Select the unassigned variable with the Minimum Remaining Values (MRV)."""
        least = float("inf")
        var = None

        for key, domain in self._domain.items():
            if key in self._assigned or len(domain) <= 1:
                continue

            if len(domain) < least:
                least = len(domain)
                var = key

        return var

    def variables_setup(self, board: list[list[int]]) -> None:
        """Reset state, validate board, and initialize domains and step queues."""
        self.__reset_solver()
        self._validate_board(board)

        for i in range(9):
            for j in range(9):
                if board[i][j] != 0:
                    self._domain[(i, j)] = {board[i][j]}
                    self._variables.remove((i, j))
                    self._assigned.add((i, j))

        # Initialize step-by-step state so step() can be called right after variables_setup()
        self._step_board = copy.deepcopy(board)

        self._step_queue = deque(
            (key, neigh)
            for key in self._domain
            for neigh in self.neighbour(*key)
        )

        self._step_queued = set(self._step_queue)

    def _solve(self, board: list[list[int]]) -> list[list[int]] | None:
        if not self.arc():
            return None

        if self._is_solved():
            solved_board = self._sync_board_from_domains(board)
            self._record_trace("solved", board=copy.deepcopy(solved_board))

            return solved_board

        selected = self.select_var()

        if selected is None:
            return None

        i, j = selected
        backup = copy.deepcopy(self._domain)

        for value in sorted(backup[(i, j)]):
            self._assigned.add((i, j))
            queue = deque((neigh, (i, j)) for neigh in self.neighbour(i, j))

            self._domain[(i, j)] = {value}
            board[i][j] = value

            self._record_trace(
                "branch",
                cell=[i, j],
                value=value,
                board=copy.deepcopy(board),
                domain=self._domain_snapshot(),
            )

            if self.arc(queue):
                result = self._solve(board)

                if result:
                    return result

            self._record_trace("backtrack", cell=[i, j], value=value)
            board[i][j] = 0

            self._domain = copy.deepcopy(backup)
            self._assigned.remove((i, j))

        return None

    def solve(self, board: list[list[int]]) -> list[list[int]] | None:
        """Solve the provided 9x9 board using AC-3 + backtracking."""
        self.variables_setup(board)

        return self._solve(board)

    def _rollback_step_branch(self) -> dict | None:
        """Pop the latest search frame and advance to its next candidate value."""
        while self._step_stack:
            frame = self._step_stack[-1]

            cell = frame["cell"]
            r, c = cell

            # Restore state before the previous guess
            self._domain = copy.deepcopy(frame["domain_backup"])

            self._assigned = set(frame["assigned_backup"])
            self._step_board = copy.deepcopy(frame["board_backup"])

            self._step_queue.clear()
            self._step_queued.clear()

            if frame["candidates"]:
                next_val = frame["candidates"].pop(0)

                self._assigned.add(cell)

                self._domain[cell] = {next_val}
                self._step_board[r][c] = next_val

                for neigh in self.neighbour(r, c):
                    arc_pair = (neigh, cell)

                    if arc_pair not in self._step_queued:
                        self._step_queue.append(arc_pair)
                        self._step_queued.add(arc_pair)

                return self._record_trace(
                    "backtrack_branch",
                    cell=[r, c],

                    value=next_val,
                    remaining_candidates=list(frame["candidates"]),
                    board=copy.deepcopy(self._step_board),
                    domain=self._domain_snapshot(),
                )

            self._step_stack.pop()
            self._record_trace("backtrack_exhausted", cell=[r, c])

        self._step_done = True
        self._step_solved = False

        self._step_queue.clear()
        self._step_queued.clear()

        return self._record_trace("unsolvable")

    def step(self) -> dict:
        """
        Advance the solve by one micro-step (one arc revision or one branch choice).
        Returns the trace event produced by this step along with current status flags.
        """
        if self._step_board is None:
            raise RuntimeError("Solver is not initialized. Call variables_setup(board) first.")

        if self._step_done:
            return {
                "done": True,
                "solved": self._step_solved,

                "board": copy.deepcopy(self._step_board),
                "event": {"action": "finished"},
            }

        if self._step_queue:
            arc_pair = self._step_queue.popleft()

            self._step_queued.discard(arc_pair)
            (r1, c1), (r2, c2) = arc_pair

            revised = self.revise(r1, c1, r2, c2)
            event = self._trace[-1]

            if revised:
                if len(self._domain[(r1, c1)]) == 0:
                    self._record_trace("contradiction", cell=[r1, c1], arc=[[r1, c1], [r2, c2]])

                    event = self._rollback_step_branch() or event
                else:
                    if len(self._domain[(r1, c1)]) == 1:
                        self._step_board[r1][c1] = next(iter(self._domain[(r1, c1)]))

                    for neigh in self.neighbour(r1, c1):
                        next_arc = (neigh, (r1, c1))

                        if next_arc not in self._step_queued:
                            self._step_queue.append(next_arc)
                            self._step_queued.add(next_arc)

            if not self._step_done and self._is_solved():
                self._sync_board_from_domains(self._step_board)
                self._step_done = True

                self._step_solved = True
                event = self._record_trace("solved", board=copy.deepcopy(self._step_board))

            return {
                "done": self._step_done,
                "solved": self._step_solved,

                "board": copy.deepcopy(self._step_board),
                "event": event,
            }

        if self._is_solved():
            self._sync_board_from_domains(self._step_board)

            self._step_done = True
            self._step_solved = True

            event = self._record_trace("solved", board=copy.deepcopy(self._step_board))

            return {
                "done": True,
                "solved": True,

                "board": copy.deepcopy(self._step_board),
                "event": event,
            }

        selected = self.select_var()

        if selected is None:
            event = self._rollback_step_branch()

            return {
                "done": self._step_done,
                "solved": self._step_solved,

                "board": copy.deepcopy(self._step_board),
                "event": event,
            }

        r, c = selected

        candidates = sorted(self._domain[(r, c)])
        chosen = candidates.pop(0)

        self._step_stack.append({
            "cell": (r, c),

            "candidates": candidates,
            "domain_backup": copy.deepcopy(self._domain),

            "assigned_backup": set(self._assigned),
            "board_backup": copy.deepcopy(self._step_board),
        })

        self._assigned.add((r, c))

        self._domain[(r, c)] = {chosen}
        self._step_board[r][c] = chosen

        for neigh in self.neighbour(r, c):
            arc_pair = (neigh, (r, c))

            if arc_pair not in self._step_queued:
                self._step_queue.append(arc_pair)
                self._step_queued.add(arc_pair)

        event = self._record_trace(
            "branch",
            cell=[r, c],

            value=chosen,
            remaining_candidates=list(candidates),
            board=copy.deepcopy(self._step_board),
            domain=self._domain_snapshot(),
        )

        return {
            "done": self._step_done,
            "solved": self._step_solved,
            "board": copy.deepcopy(self._step_board),
            "event": event,
        }

    def arc_consistency_trace(self) -> list[dict]:
        """Return a copy of the recorded AC-3 and search trace."""
        return copy.deepcopy(self._trace)

    @staticmethod
    def hint(board: list[list[int]]) -> dict:
        """
        Suggest a single valid next move for `board` without mutating it.
        Prefers a forced single-candidate cell from AC-3, falling back to a
        full solve on a temporary solver instance.

        A stateless value as a single board that has been entered by the user
        might have multiple solutions, which can be guided by the solving user
        """
        temp_solver = SudokoSolver()
        board_copy = copy.deepcopy(board)
        temp_solver.variables_setup(board_copy)

        if not temp_solver.arc():
            raise ValueError("Current board has no valid solution.")

        # Prefer a cell narrowed down to 1 candidate purely by AC-3
        for r in range(9):
            for c in range(9):
                if board[r][c] == 0 and len(temp_solver._domain[(r, c)]) == 1:
                    val = next(iter(temp_solver._domain[(r, c)]))
                    return {
                        "row": r,
                        "col": c,
                        "value": val,
                        "explanation": (
                            f"Arc consistency eliminates all other candidates for cell ({r + 1}, {c + 1}), "
                            f"leaving {val} as the only valid digit."
                        ),
                    }

        # Otherwise solve the temporary board and suggest the most constrained empty cell
        target = temp_solver.select_var()

        solved_board = temp_solver._solve(board_copy)

        if solved_board is None:
            raise ValueError("Current board has no valid solution.")

        if target is None:
            for r in range(9):
                for c in range(9):
                    if board[r][c] == 0:
                        target = (r, c)

                        break

                if target is not None:
                    break

        if target is None:
            raise ValueError("Board is already completely filled.")

        r, c = target
        val = solved_board[r][c]

        return {
            "row": r,
            "col": c,
            "value": val,
            "explanation": (
                f"Placing {val} at cell ({r + 1}, {c + 1}) keeps the puzzle solvable "
                f"based on constraint propagation and search."
            ),
        }
