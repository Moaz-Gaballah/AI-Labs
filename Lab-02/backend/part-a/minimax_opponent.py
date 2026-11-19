from __future__ import annotations

from game import Game

class MinimaxOpponent:
    def alpha_beta_search(self, game: Game) -> int:
        """
        Starts the minimax search with alpha-beta pruning and returns 
        the optimal column (action) for the current player.
        """
        best_score = -float("inf") if game.turn == 0 else float("inf")
        best_action = None

        alpha = -float("inf")
        beta = float("inf")

        for action in game.actions():
            next_game = game.result(action)

            if game.turn == 0:
                score = self.__min_value(next_game, alpha, beta)

                if score > best_score:
                    best_score = score
                    best_action = action

                alpha = max(alpha, score)
            else:
                score = self.__max_value(next_game, alpha, beta)

                if score < best_score:
                    best_score = score
                    best_action = action

                beta = min(beta, best_score)

        return best_action

        return best_action # returns the best column index (0-6)

    def __max_value(self, game: Game, alpha: float, beta: float) -> float:
        if game.terminal():
            return game.utility()  # Evaluates the score when the board is full

        val = -float("inf")

        for a in game.actions():
            val2 = self.__min_value(game.result(a), alpha, beta)

            if val2 > val:
                val = val2
                alpha = max(alpha, val)

            if val >= beta:
                return val

        return val

    def __min_value(self, game: Game, alpha: float, beta: float) -> float:
        if game.terminal():
            return game.utility() # Evaluates the score when the board is full

        val = float("inf")

        for action in game.actions():
            val2 = self.__max_value(game.result(action), alpha, beta)

            if val2 < val:
                val = val2
                beta = min(beta, val)

            if val <= alpha:
                return val

        return val
