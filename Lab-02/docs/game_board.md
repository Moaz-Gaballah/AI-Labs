# Connect 4: Game Implementation & Bitboard Architecture

## 1. Introduction & Variant Rules
Unlike standard Connect 4 rules—which terminate immediately upon finding the first connected four—this variant continues until the board is completely full. The winner is determined by the player who accumulates the higher total number of connected fours across the entire board.

## 2. Bitboard Architecture & Column-Major Layout
To achieve high performance and efficient bitwise operations, the game state is modeled using a **49-bit bitboard architecture** organized in a **column-major** layout.

Rather than a standard 42-bit grid (7 columns $\times$ 6 rows), each of the 7 columns is expanded to 7 vertical bits. This structure optimizes bitwise shifts for win detection:
* **Vertical win checks:** Shift by $1$ bit (`>> 1`)
* **Horizontal win checks:** Shift by $7$ bits (`>> 7`)
* **Diagonal win checks:** Shift by $6$ or $8$ bits (`>> 6` and `>> 8`)

## 3. Sentinel Bits & Preventing Column Bleed
Because computers handle bits in a linear strip, shifting pieces sideways or diagonally can cause bits to "bleed" from the top of one column into the bottom of the next, invalidating the board state.

To prevent this, each column includes an invisible sentinel padding bit at its top:
* Each column contains **6 playable rows + 1 sentinel bit**.
* Total bits = $7 \text{ columns} \times 7 \text{ bits per column} = 49 \text{ bits}$.
* The sentinel bits are distributed across the bitboard at indices **6, 13, 20, 27, 34, 41, and 48**.
* These sentinel bits are permanently maintained as zeros, acting as impassable mathematical walls that stop column bleed during bitwise shift operations.

## 4. Terminal State & $O(1)$ Full-Board Check
To achieve an $O(1)$ time complexity for checking whether the game has reached its terminal state (a full board), the combined occupancy mask of all players is evaluated against a precomputed **42-bit playable mask**.

### Why not a naive 49-bit "all ones" check?
A naive 49-bit integer full of ones would include the sentinel padding bits. Since sentinel bits must always remain `0`, a direct equality or XOR check against a full 49-bit mask would fail.

### The 42-Bit Playable Mask Solution
Instead, we use a precomputed playable mask that activates *only* the 6 playable rows per column while intentionally keeping the sentinel positions as zeros.

* **Mathematical Derivation:**
  $$\text{PLAYABLE\_MASK} = \sum_{col=0}^{6} \left( (2^6 - 1) \ll (7 \times col) \right)$$
* **Exact Decimal Value:** `4,398,046,511,103`
* **Hexadecimal Value:** `0x3F3F3F3F3F3F3F`

### Terminal Evaluation
During the game loop, the total board occupancy (Player 1 bitboard OR Player 2 bitboard) is XORed against the `PLAYABLE_MASK`. When all 42 playable slots are occupied, the result yields `0`:
$$\text{board} \oplus \text{PLAYABLE\_MASK} = 0$$
