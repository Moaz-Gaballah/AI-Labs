import { Component, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { LabLayoutComponent } from '../../layout/lab-layout.component';
import { PuzzleBoardComponent } from './puzzle-board.component';
import { PuzzleService } from './puzzle.service';
import {
  ALGORITHM_LABELS,
  Algorithm,
  HEURISTIC_LABELS,
  Heuristic,
  Stats,
  flattenBoard,
  isSolved,
  nestBoard,
} from './puzzle.models';

const SOLVED_BOARD = [1, 2, 3, 4, 5, 6, 7, 8, 0];

// How long each displayed frame stays on screen, and the most frames an
// animation will ever show. Multiplying the two gives the animation's hard
// ceiling (120 * 50 = 6s), no matter how long the solution path is. BFS/A*
// solutions are short (usually well under 50 steps) so every step is shown
// at ANIMATION_FRAME_MS each; a DFS/IDS solution can be tens of thousands
// of boards long (DFS has no shortest-path guarantee, so even a 1-move
// puzzle can produce a 100,000+ move "solution"), so for those the steps
// shown are sampled evenly across the path rather than played one by one —
// otherwise the animation would run for hours instead of seconds.
const ANIMATION_FRAME_MS = 120;
const ANIMATION_MAX_FRAMES = 50;

@Component({
  selector: 'app-puzzle-8',
  standalone: true,
  imports: [CommonModule, FormsModule, LabLayoutComponent, PuzzleBoardComponent],
  templateUrl: './puzzle-8.component.html',
  styleUrl: './puzzle-8.component.css',
})
export class Puzzle8Component implements OnDestroy {
  readonly Algorithm = Algorithm;
  readonly Heuristic = Heuristic;
  readonly algorithms = Object.values(Algorithm);
  readonly algorithmLabels = ALGORITHM_LABELS;
  readonly heuristicOptions = Object.values(Heuristic).map((value) => ({
    value,
    label: HEURISTIC_LABELS[value],
  }));

  board = [...SOLVED_BOARD];
  boardValid = true;

  /** Which algorithm is picked in the choice menu; the heuristic dropdown
   *  only shows once this is ASTAR. */
  selectedAlgorithm: Algorithm | null = null;
  heuristic: Heuristic = Heuristic.MANHATTAN;

  solving = false;
  animating = false;
  error: string | null = null;
  stats: Stats | null = null;

  /** Every board state returned by the backend, flattened to length-9 arrays. */
  solutionBoards: number[][] = [];
  /** Exact index into solutionBoards currently on screen — drives both the
   *  auto-play animation and the manual scrub bar, so either one can take
   *  over from the other at any time. */
  stepIndex = 0;
  private animationTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private puzzleService: PuzzleService) {}

  ngOnDestroy() {
    this.stopAnimation();
  }

  onBoardChange(board: number[]) {
    this.board = board;
  }

  onValidityChange(valid: boolean) {
    this.boardValid = valid;
  }

  selectAlgorithm(algorithm: Algorithm) {
    if (this.solving || this.animating) return;
    this.selectedAlgorithm = algorithm;
  }

  /** True the moment the board itself (not any search result) already
   *  matches a goal layout — checked client-side so an already-solved
   *  board never even reaches the backend. */
  get isAlreadySolved(): boolean {
    return this.boardValid && isSolved(this.board);
  }

  get canSolve(): boolean {
    return (
      this.boardValid &&
      !!this.selectedAlgorithm &&
      !this.solving &&
      !this.animating &&
      !this.isAlreadySolved
    );
  }

  solve() {
    if (!this.selectedAlgorithm || this.solving || this.animating) return;

    // Short-circuit entirely on the frontend — no request is sent for a
    // board that's already a goal state.
    if (this.isAlreadySolved) {
      this.error = null;
      this.stats = null;
      this.solutionBoards = [];
      this.stepIndex = 0;
      return;
    }

    if (!this.canSolve) return;

    const algorithm = this.selectedAlgorithm;
    this.stopAnimation();
    this.solving = true;
    this.error = null;
    this.stats = null;
    this.solutionBoards = [];
    this.stepIndex = 0;

    const req = {
      board: nestBoard(this.board),
      algorithm,
      heuristic: algorithm === Algorithm.ASTAR ? this.heuristic : undefined,
    };

    this.puzzleService.solve(req).subscribe({
      next: (res) => {
        this.solutionBoards = res.moves.map(flattenBoard);
        this.stats = res.stats;
        this.solving = false;
        this.playAnimation();
      },
      error: (err) => {
        this.error = err?.error?.detail ?? 'Something went wrong solving this board.';
        this.solving = false;
      },
    });
  }

  replay() {
    if (this.solutionBoards.length) {
      this.playAnimation();
    }
  }

  /** Manual scrubbing — drag the bar or hit prev/next to jump straight to
   *  any exact step, at full resolution (never sampled, unlike playback on
   *  a very long path). Takes over from the running animation if any. */
  scrubTo(index: number) {
    if (!this.solutionBoards.length) return;
    this.stopAnimation();
    this.stepIndex = Math.max(0, Math.min(index, this.solutionBoards.length - 1));
    this.board = this.solutionBoards[this.stepIndex];
  }

  stepBy(delta: number) {
    this.scrubTo(this.stepIndex + delta);
  }

  private playAnimation() {
    this.stopAnimation();
    const totalSteps = this.solutionBoards.length;
    if (!totalSteps) return;

    // Evenly-spaced sampling stride so the whole path, however long, plays
    // out in at most ANIMATION_MAX_FRAMES frames.
    const stride = Math.max(1, Math.ceil((totalSteps - 1) / ANIMATION_MAX_FRAMES));

    this.animating = true;
    this.stepIndex = 0;
    this.board = this.solutionBoards[0];

    this.animationTimer = setInterval(() => {
      this.stepIndex = Math.min(this.stepIndex + stride, totalSteps - 1);
      this.board = this.solutionBoards[this.stepIndex];

      if (this.stepIndex >= totalSteps - 1) {
        this.stopAnimation();
      }
    }, ANIMATION_FRAME_MS);
  }

  private stopAnimation() {
    if (this.animationTimer !== null) {
      clearInterval(this.animationTimer);
      this.animationTimer = null;
    }
    this.animating = false;
  }
}
