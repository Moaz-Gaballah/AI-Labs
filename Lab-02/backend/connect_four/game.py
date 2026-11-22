class Game:
    """
    Connect 4 Game Implementation using a Column-Major Bitboard Architecture.

    Unlike standard rules that end on the first connected 4, this variant 
    continues until the board is completely full, and the winner is determined 
    by who has the highest number of connected 4s.
    """

    # Precomputed 49-bit playable mask for terminal state
    TERMINAL_MASK = 279258638311359  # Hex: FDFBF7EFDFBF

    # Precomputed 49-bit mask for overflowing/invalid state
    OVERFLOW_MASK = 283691315109952  # Hex: 1020408102040

    # Chose a center to side ordering as middle moves can
    # be more important leading to more pruning.
    MOVE_ORDERING = [3, 2, 4, 1, 5, 0, 6] # center, 1 left and 1 right, repeat.

    def __init__(self, player_1=0, player_2=0, computer_turn=1, K=None):
        self.player_1 = player_1
        self.player_2 = player_2
        self.computer_turn = computer_turn

        if K is not None and K < 1:
            raise ValueError("Depth limit \'k'\' can't be less than 1, got ", K)

        self.max_depth = K

    @property
    def board(self) -> int:
        """Returns the combined occupancy bitboard of all players (Player 1 OR Player 2)."""
        return self.player_1 | self.player_2

    @property
    def turn(self) -> int:
        """
        Determines whose turn it is.
            Player 1 = 0   -   Player 2 = 1
        """
        total_pieces = self.player_1.bit_count() + self.player_2.bit_count()

        return total_pieces % 2

    def terminal(self) -> bool:
        """
        Checks in O(1) time if the board is completely full.
        """
        if (self.player_1 & self.player_2) != 0 or (self.board & self.OVERFLOW_MASK) != 0:
            return False

        return (self.board & self.TERMINAL_MASK) == self.TERMINAL_MASK

    def actions(self) -> list[int]:
        """
        Returns a list of valid column indices (0 through 6) where a piece can be dropped.
        A column is available if its top playable row (bit index 7 * col + 5) is empty.
        """
        valid_actions = []

        for col in self.MOVE_ORDERING:
            top_bit = 7 * col + 5

            if (self.board & (1 << top_bit)) == 0:
                valid_actions.append(col)

        return valid_actions

    def result(self, col: int) -> 'Game':
        """
        Returns a NEW Game instance resulting from dropping a piece in column `col`
        for the current player. Essential for Minimax search tree exploration.
        """
        current_player = self.turn

        # Clone current bitboards into a new state
        new_p1 = self.player_1
        new_p2 = self.player_2

        if col not in self.actions():
            return Game(new_p1, new_p2, computer_turn=self.computer_turn, K=self.max_depth)

        col_base = 7 * col

        for row in range(6):
            bit_pos = col_base + row

            if (self.board & (1 << bit_pos)) == 0:
                if current_player == 0:
                    new_p1 |= (1 << bit_pos)
                else:
                    new_p2 |= (1 << bit_pos)

                break

        return Game(new_p1, new_p2, computer_turn=self.computer_turn, K=self.max_depth)

    @staticmethod
    def count_connected_fours(player_board: int) -> int:
        """
        Counts the total number of connected 4s for the specified player.
        """
        count = 0

        # check the horizontal rows and count 4s
        four_in_row = (1 << 0) | (1 << 7) | (1 << 14) | (1 << 21)

        for row in range(6):
            for col in range(4):
                window = four_in_row << (7 * col + row)

                if (player_board & window) == window:
                    count += 1


        # check the vertical columns and count 4s
        four_in_col = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3)

        for col in range(7):
            col_base = 7 * col

            for row_offset in range(3):
                window = four_in_col << (col_base + row_offset)

                if (player_board & window) == window:
                    count += 1

        # check the left to right diagonals and count 4s
        four_diag_up = (1 << 0) | (1 << 8) | (1 << 16) | (1 << 24)

        for row in range(3):
            for col in range(4):
                window = four_diag_up << (7 * col + row)

                if (player_board & window) == window:
                    count += 1

        # check the right to left diagonals and count 4s
        four_diag_down = (1 << 3) | (1 << 9) | (1 << 15) | (1 << 21)

        for row in range(3):
            for col in range(4):
                window = four_diag_down << (7 * col + row)

                if (player_board & window) == window:
                    count += 1

        return count

    def utility(self) -> int:
        """
        Evaluation/Utility function for terminal or heuristic states.
        Since the goal is to maximize connected 4s, the score is
        (Player 1 Fours - Player 2 Fours) from Player 1's perspective.
        """
        fours_p1 = self.count_connected_fours(self.player_1)
        fours_p2 = self.count_connected_fours(self.player_2)

        return fours_p1 - fours_p2

    def winner(self) -> int:
        """
        Determines the winner at terminal state.
        Returns: 0 for Player 1, 1 for Player 2, or -1 for a tie.
        """
        fours_p1 = self.count_connected_fours(self.player_1)
        fours_p2 = self.count_connected_fours(self.player_2)

        if fours_p1 > fours_p2:
            return 0
        elif fours_p2 > fours_p1:
            return 1
        return -1  # Tie state indicator

    def to_matrix(self) -> list[list[int]]:
        """
        Helper for the API/UI layer: renders the bitboards as a 6x7 grid of
        ints (0 = empty, 1 = player 1, 2 = player 2), with row 0 as the TOP
        row of the board (natural top-down rendering order).
        """
        grid = [[0] * 7 for _ in range(6)]

        for col in range(7):
            col_base = 7 * col

            for row in range(6):
                bit = 1 << (col_base + row)

                if self.player_1 & bit:
                    grid[5 - row][col] = 1
                elif self.player_2 & bit:
                    grid[5 - row][col] = 2

        return grid

    def start(self, K: int, computer_turn: int = 1):
        if K < 1:
            raise ValueError("K (max_depth) must be at least 1.")
        if computer_turn not in (0, 1):
            raise ValueError("starting_turn and computer_turn must be 0 or 1.")

        self.player_1 = 0
        self.player_2 = 0

        self.max_depth = K
        self.computer_turn = computer_turn
