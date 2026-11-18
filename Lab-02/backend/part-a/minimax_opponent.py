from .game import Game

class MinimaxOpponent:
    def alpha_beta_search(self, game: Game) -> int:
        """
        Starts the minimax search with alpha-beta pruning and returns 
        the optimal column (action) for the current player.
        """
        best_score = -float("inf") if game.turn == 0 else float("inf") # depends on perspective, or maximize for P1
        best_action = None

        alpha = -float("inf")
        beta = float("inf")

        # TODO: Loop through game.actions(), call result(action), and evaluate via min/max helpers
        for action in game.actions():
            next_game = game.result(action)
            # score = self.__min_value(...) or similar
            pass

        return best_action # returns the best column index (0-6)

    def __max_value(self, game: Game, alpha: int, beta: int) -> int:
        if game.terminal():
            return game.utility()  # Evaluates the score when the board is full

        val = -float("inf")

        # TODO: Implement max value logic with alpha-beta pruning
        for action in game.actions():
            next_game = game.result(action)
            pass

        return val

    def __min_value(self, game: Game, alpha: int, beta: int) -> int:
        if game.terminal():
            return game.utility() # Evaluates the score when the board is full

        val = float("inf")

        # TODO: Implement min value logic with alpha-beta pruning
        for action in game.actions():
            next_game = game.result(action)
            pass

        return val
