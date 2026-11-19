from __future__ import annotations

from game import Game

class MinimaxOpponent:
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

        print(f"{prefix}{connector}#{node_id} ({move_str}, {node['role']}, d={node['depth']}, score={node['score']}){cutoff}{star}")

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

        best_score = -float("inf") if is_max_root else float("inf")
        best_action = None

        alpha = -float("inf")
        beta = float("inf")

        for action in game.actions():
            next_game = game.result(action)

            child_role = "MIN" if is_max_root else "MAX"
            child_id = self._new_node(parent_id=root_id, action=action, depth=1, role=child_role)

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

        # TODO: Print the full tree to the terminal
        return best_action, favored_path

    def __max_value(self, game: Game, alpha: float, beta: float, node_id: int, depth: int) -> float:
        if game.terminal():
            score = game.utility()

            self.tree[node_id]["score"] = score

            return score

        if self.max_depth == depth:
            score = self.heuristic(game)

            self.tree[node_id]["score"] = score

            return score

        val = -float("inf")

        for a in game.actions():
            child_id = self._new_node(parent_id=node_id, action=a, depth=depth + 1, role="MIN")
            val2 = self.__min_value(game.result(a), alpha, beta, child_id, depth + 1)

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

        if self.max_depth == depth:
            score = self.heuristic(game)

            self.tree[node_id]["score"] = score

            return score

        val = float("inf")

        for action in game.actions():
            child_id = self._new_node(parent_id=node_id, action=action, depth=depth + 1, role="MAX")

            val2 = self.__max_value(game.result(action), alpha, beta, child_id, depth + 1)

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

    def heuristic(self, state: Game) -> int:
        """
        Empty heuristic placeholder for non-terminal states at depth cutoff K.
        Convention: higher values favor the computer, lower values favor the human.
        """
        return 0
