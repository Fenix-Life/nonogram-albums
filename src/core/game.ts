import { column, isSolved, lineMatches, type Puzzle } from './nonogram';

export const enum Mark {
  Empty = 0,
  Filled = 1,
  Crossed = 2,
}

export type Tool = 'fill' | 'cross';

export interface MoveResult {
  changed: boolean;
  /** forgiving mode: the player tried to fill a cell that must be empty */
  mistake: boolean;
  solved: boolean;
}

/** Player progress on one puzzle. Pure state, no rendering. */
export class Game {
  readonly marks: Mark[][];
  mistakes = 0;
  hintsUsed = 0;
  /** cross out the rest of a line once its clue is satisfied */
  autoCrossEnabled = true;

  constructor(
    readonly puzzle: Puzzle,
    /** forgiving: a wrong fill becomes a cross and counts as a mistake */
    readonly forgiving = true,
    saved?: string,
  ) {
    this.marks = Array.from({ length: puzzle.height }, () => new Array<Mark>(puzzle.width).fill(Mark.Empty));
    if (saved && saved.length === puzzle.width * puzzle.height) {
      [...saved].forEach((ch, i) => {
        const v = Number(ch);
        if (v === 1 || v === 2) this.marks[Math.floor(i / puzzle.width)][i % puzzle.width] = v as Mark;
      });
    }
  }

  get solved(): boolean {
    return isSolved(this.filledGrid(), this.puzzle.solution);
  }

  filledGrid(): boolean[][] {
    return this.marks.map((row) => row.map((m) => m === Mark.Filled));
  }

  rowDone(r: number): boolean {
    return lineMatches(this.filledGrid()[r], this.puzzle.rowClues[r]);
  }

  colDone(c: number): boolean {
    return lineMatches(column(this.filledGrid(), c), this.puzzle.colClues[c]);
  }

  /** What a drag that starts on (r, c) with this tool should paint. */
  targetFor(r: number, c: number, tool: Tool): Mark {
    const cur = this.marks[r][c];
    if (tool === 'fill') return cur === Mark.Filled ? Mark.Empty : Mark.Filled;
    return cur === Mark.Crossed ? Mark.Empty : Mark.Crossed;
  }

  /** Sets a cell to `target`. Drags only overwrite cells that match the drag's starting state. */
  set(r: number, c: number, target: Mark): MoveResult {
    const cur = this.marks[r][c];
    if (cur === target) return { changed: false, mistake: false, solved: this.solved };
    // Don't let a fill-drag paint over crosses or an erase-drag wipe the other mark type.
    if (target !== Mark.Empty && cur !== Mark.Empty) return { changed: false, mistake: false, solved: this.solved };

    if (target === Mark.Filled && this.forgiving && !this.puzzle.solution[r][c]) {
      this.marks[r][c] = Mark.Crossed;
      this.mistakes++;
      this.autoCross(r, c);
      return { changed: true, mistake: true, solved: false };
    }
    this.marks[r][c] = target;
    this.autoCross(r, c);
    return { changed: true, mistake: false, solved: this.solved };
  }

  /** Reveals one cell that is still wrong. Returns its position or null if nothing to reveal. */
  hint(): { r: number; c: number } | null {
    const { solution } = this.puzzle;
    for (let r = 0; r < solution.length; r++)
      for (let c = 0; c < solution[r].length; c++) {
        const want = solution[r][c];
        const m = this.marks[r][c];
        if (want && m !== Mark.Filled) {
          this.marks[r][c] = Mark.Filled;
          this.hintsUsed++;
          this.autoCross(r, c);
          return { r, c };
        }
        if (!want && m === Mark.Filled) {
          this.marks[r][c] = Mark.Crossed;
          this.hintsUsed++;
          this.autoCross(r, c);
          return { r, c };
        }
      }
    return null;
  }

  /**
   * When the row or column through (r, c) matches its clue (the clue turns grey),
   * cross out its remaining empty cells. The player's own crosses and fills stay as they are.
   */
  autoCross(r: number, c: number): void {
    if (!this.autoCrossEnabled) return;
    if (this.rowDone(r)) for (let x = 0; x < this.puzzle.width; x++) if (this.marks[r][x] === Mark.Empty) this.marks[r][x] = Mark.Crossed;
    if (this.colDone(c)) for (let y = 0; y < this.puzzle.height; y++) if (this.marks[y][c] === Mark.Empty) this.marks[y][c] = Mark.Crossed;
  }

  reset(): void {
    for (const row of this.marks) row.fill(Mark.Empty);
  }

  serialize(): string {
    return this.marks.map((row) => row.join('')).join('');
  }
}
