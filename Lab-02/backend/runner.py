from sudoko import SudokoSolver

import json
from pathlib import Path
import copy

def main():
	# path = Path("board.json")
	# path = Path("AI_Escargot.json")
	path = Path("2012_grid.json")
	with path.open("r", encoding='utf-8') as f:
		data = json.load(f)

	board = data['board']

	solver = SudokoSolver()

	solved = solver.solve(copy.deepcopy(board))
	print(solved)

if __name__=="__main__":
	main()
