from __future__ import annotations

from .game import Game

# Precompute all 69 valid 4-in-a-row bitmasks on the 7x7 column-major board
# (bit = 7 * col + row; stride +7 = next column, stride +1 = next row)
_FOUR_IN_ROW = (1 << 0) | (1 << 7) | (1 << 14) | (1 << 21)
_FOUR_IN_COL = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3)
_FOUR_DIAG_UP = (1 << 0) | (1 << 8) | (1 << 16) | (1 << 24)
_FOUR_DIAG_DOWN = (1 << 3) | (1 << 9) | (1 << 15) | (1 << 21)

WINDOW_MASKS: list[int] = []

# 6 rows * 4 horizontal positions = 24 windows
for _row in range(6):
    for _col in range(4):
        WINDOW_MASKS.append(_FOUR_IN_ROW << (7 * _col + _row))

# 7 cols * 3 vertical positions = 21 windows
for _col in range(7):
    _base = 7 * _col
    for _r_off in range(3):
        WINDOW_MASKS.append(_FOUR_IN_COL << (_base + _r_off))

# 3 rows * 4 up-right diagonal positions = 12 windows
for _row in range(3):
    for _col in range(4):
        WINDOW_MASKS.append(_FOUR_DIAG_UP << (7 * _col + _row))

# 3 rows * 4 down-right diagonal positions = 12 windows
for _row in range(3):
    for _col in range(4):
        WINDOW_MASKS.append(_FOUR_DIAG_DOWN << (7 * _col + _row))


class MinimaxOpponent:

    # Weights for unblocked 4-cell windows containing 1, 2, 3, or 4 own pieces
    WINDOW_WEIGHTS: dict[int, int] = {
        1: 4 ** 1,
        2: 4 ** 2,
        3: 4 ** 3,
        4: 4 ** 4,
    }

    def __init__(self) -> None:
        self.max_depth = float("inf")
        self.tree: dict[int, dict] = {}
        self._next_id: int = 0

    def _new_node(self, parent_id: int | None, action: int | None, depth: int, role: str) -> int:
        node_id = self._next_id

        self._next_id += 1

        self.tree[node_id] = {
            "id": node_id,
            "parent": parent_id,
            "children": [],
            "action": action,
            "depth": depth,
            "role": role,
            "score": None,
            "best_child": None,
            "cutoff_triggered": False,
            "heuristic_score": None,
            "board": None
        }

        if parent_id is not None:
            self.tree[parent_id]["children"].append(node_id)

        return node_id

    def get_favored_path(self, root_id: int = 0) -> list[int]:
        """Traces node IDs along the chosen best children from root down."""
        path = []
        curr = root_id

        while curr is not None and curr in self.tree:
            path.append(curr)
            curr = self.tree[curr]["best_child"]

        return path

    def print_tree(self, node_id: int = 0, prefix: str = "", is_last: bool = True, favored: set[int] | None = None) -> None:
        """Prints a readable tree in the terminal and marks the favored path."""
        if not self.tree or node_id not in self.tree:
            return
        if favored is None:
            favored = set(self.get_favored_path(node_id))

        node = self.tree[node_id]

        connector = "└── " if is_last else "├── "

        star = " [FAVORED]" if node_id in favored else ""

        cutoff = " [CUTOFF]" if node["cutoff_triggered"] else ""
        move_str = "ROOT" if node["action"] is None else f"col={node['action']}"

        h_str = f", h={node['heuristic_score']}" if node.get("heuristic_score") is not None else ""
        print(f"{prefix}{connector}#{node_id} ({move_str}, {node['role']}, d={node['depth']}, score={node['score']}{h_str}){cutoff}{star}")

        child_prefix = prefix + ("    " if is_last else "│   ")
        children = node["children"]

        for i, child_id in enumerate(children):
            self.print_tree(child_id, child_prefix, i == len(children) - 1, favored)

    def alpha_beta_search(self, game: Game) -> tuple[int | None, list[int]]:
        """
        Starts the minimax search with alpha-beta pruning and returns
        the optimal column (action) and the favored node ID path.
        """
        if game.max_depth is not None:
            self.max_depth = game.max_depth

        self.tree = {}
        self._next_id = 0

        is_max_root = game.turn == 0

        root_id = self._new_node(parent_id=None, action=None, depth=0, role="MAX" if is_max_root else "MIN")
        self.tree[root_id]["board"] = game.to_matrix()

        best_score = -float("inf") if is_max_root else float("inf")
        best_action = None

        alpha = -float("inf")
        beta = float("inf")

        for action in game.actions():
            next_game = game.result(action)

            child_role = "MIN" if is_max_root else "MAX"
            child_id = self._new_node(parent_id=root_id, action=action, depth=1, role=child_role)
            self.tree[child_id]["board"] = next_game.to_matrix()

            if is_max_root:
                score = self.__min_value(next_game, alpha, beta, child_id, depth=1)
                self.tree[child_id]["score"] = score

                if score > best_score:
                    best_score = score
                    best_action = action

                    self.tree[root_id]["best_child"] = child_id

                alpha = max(alpha, score)

                if alpha >= beta:
                    self.tree[root_id]["cutoff_triggered"] = True

                    break
            else:
                score = self.__max_value(next_game, alpha, beta, child_id, depth=1)
                self.tree[child_id]["score"] = score

                if score < best_score:
                    best_score = score
                    best_action = action

                    self.tree[root_id]["best_child"] = child_id

                beta = min(beta, best_score)

                if beta <= alpha:
                    self.tree[root_id]["cutoff_triggered"] = True

                    break

        self.tree[root_id]["score"] = best_score if game.actions() else None

        favored_path = self.get_favored_path(root_id)

        self.print_tree(root_id, favored=set(favored_path))

        return best_action, favored_path

    def __max_value(self, game: Game, alpha: float, beta: float, node_id: int, depth: int) -> float:
        if game.terminal():
            score = game.utility()

            self.tree[node_id]["score"] = score

            return score

        if self.max_depth == depth and not game.terminal():
            score = self.heuristic(game, node_id)

            self.tree[node_id]["score"] = score

            return score

        val = -float("inf")

        for a in game.actions():
            child_id = self._new_node(parent_id=node_id, action=a, depth=depth + 1, role="MIN")
            next_state = game.result(a)
            self.tree[child_id]["board"] = next_state.to_matrix()
            val2 = self.__min_value(next_state, alpha, beta, child_id, depth + 1)

            self.tree[child_id]["score"] = val2

            if val2 > val:
                val = val2

                self.tree[node_id]["best_child"] = child_id

                alpha = max(alpha, val)

            if val >= beta:
                self.tree[node_id]["score"] = val
                self.tree[node_id]["cutoff_triggered"] = True

                return val

        self.tree[node_id]["score"] = val

        return val

    def __min_value(self, game: Game, alpha: float, beta: float, node_id: int, depth: int) -> float:
        if game.terminal():
            score = game.utility()

            self.tree[node_id]["score"] = score

            return score

        if self.max_depth == depth and not game.terminal():
            score = self.heuristic(game, node_id)

            self.tree[node_id]["score"] = score

            return score

        val = float("inf")

        for action in game.actions():
            child_id = self._new_node(parent_id=node_id, action=action, depth=depth + 1, role="MAX")
            next_state = game.result(action)
            self.tree[child_id]["board"] = next_state.to_matrix()

            val2 = self.__max_value(next_state, alpha, beta, child_id, depth + 1)

            self.tree[child_id]["score"] = val2

            if val2 < val:
                val = val2

                self.tree[node_id]["best_child"] = child_id

                beta = min(beta, val)

            if val <= alpha:
                self.tree[node_id]["score"] = val
                self.tree[node_id]["cutoff_triggered"] = True

                return val

        self.tree[node_id]["score"] = val

        return val

    def count_potential(self, own_board: int, opp_board: int) -> int:
        """
        Computes a player's total positional/candidate score across all
        unblocked 4-cell windows using `WINDOW_WEIGHTS`.
        """
        groups = _count_window_groups(own_board, opp_board)

        return sum(groups[k] * self.WINDOW_WEIGHTS[k] for k in (1, 2, 3, 4))

    def heuristic(self, state: Game, node_id: int | None = None) -> int:
        """
        Evaluates a non-terminal board state at depth cutoff K.

        Must use the SAME sign convention as `Game.utility()` (positive
        favors player 1, negative favors player 2, independent of which
        player the computer is), since both feed the same MAX(=player 1) /
        MIN(=player 2) comparisons in __max_value / __min_value. This used
        to be keyed off `computer_turn` instead (positive favors the
        computer), which only agreed with `utility()` when the computer
        was player 1 -- whenever the computer played as player 2 this
        inverted the cutoff evaluation relative to what the MAX/MIN nodes
        above it expected, corrupting move selection from that depth up.
        """
        p1_potential = self.count_potential(state.player_1, state.player_2)
        p2_potential = self.count_potential(state.player_2, state.player_1)
        heuristic_score = p1_potential - p2_potential

        if node_id is not None and node_id in self.tree:
            self.tree[node_id]["heuristic_score"] = heuristic_score

        return heuristic_score



def _count_window_groups(own_board: int, opp_board: int) -> dict[int, int]:
    """
    Counts unblocked 4-cell windows for `own_board` grouped by how many
    of `own_board`'s pieces sit inside each window (1, 2, 3, or 4).
    Any window where `opp_board` has at least one piece is blocked (ignored).
    """
    counts = {1: 0, 2: 0, 3: 0, 4: 0}

    for mask in WINDOW_MASKS:
        # Blocked if the opponent occupies any cell in this 4-cell window
        if (opp_board & mask) != 0:
            continue

        own_pieces = (own_board & mask).bit_count()
        if own_pieces > 0:
            counts[own_pieces] += 1

    return counts
