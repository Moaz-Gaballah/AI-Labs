class Game:
    """
    Connect 4 Game Implementation using a Column-Major Bitboard Architecture.

    Unlike standard rules that end on the first connected 4, this variant 
    continues until the board is completely full, and the winner is determined 
    by who has the highest number of connected 4s.

    Bitboard Layout & Sentinel Bits:
    - The board is represented using 49-bit integers structured into 7 vertical 
      columns of 7 bits each (6 playable rows + 1 invisible sentinel padding bit 
      at the top of each column).
    - Sentinel bits live at indices 6, 13, 20, 27, 34, 41, and 48. They act as 
      mathematical barriers to prevent game pieces from "bleeding" into adjacent 
      columns during bitwise shift operations (used for win detection).

    Terminal State Derivation (The 42-Bit Playable Mask):
    - A naive "all ones" 49-bit mask would accidentally include the sentinel 
      padding bits, which must always remain 0.
    - To achieve an O(1) terminal check, we use a precomputed 42-bit playable mask 
      that targets *only* the 6 active rows per column.
    - Mathematically, this is built by taking a 6-bit mask (0x3F or (1 << 6) - 1), 
      shifting it across each of the 7 columns (7 * col), and summing them up:
          PLAYABLE_MASK = sum(((1 << 6) - 1) << (7 * col) for col in range(7))
      This evaluates to the exact decimal value: 4,398,046,511,103 
      (Hexadecimal: 0x3F3F3F3F3F3F3F).
    - When the combined board occupancy XORs with this mask and yields 0, the board is full.
    """

    # Precomputed 42-bit playable mask
    PLAYABLE_MASK = 279258638311359  # Hex: FDFBF7EFDFBF

    def __init__(self):
        self.player_1 = 0
        self.player_2 = 0

    @property
    def board(self) -> int:
        """Returns the combined occupancy bitboard of all players (Player 1 OR Player 2)."""
        return self.player_1 | self.player_2

    def terminal(self) -> bool:
        """
        Checks in O(1) time if the board is completely full.
        XORing the total board occupancy with the PLAYABLE_MASK will result in 
        0 if and only if all 42 playable bits are occupied.
        """
        return (self.board ^ self.PLAYABLE_MASK) == 0

    def current_player_turn(self) -> int:
        """
        Determines whose turn is it.
            Player1 = 0   -   Player2 = 1
        """
        # When both players have the same number of pieces/ones, it is player 1's turn(sum is even)
        # Otherwise it is player 2's turn(sum is odd)
        return self.player_1.bit_count() + self.player_2.bit_count() % 2
