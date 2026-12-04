/** Pure nonogram logic: no DOM, no platform. Everything here is unit-tested. */

export type Clue = number[];

/** Cell knowledge used by the solver. */
export const UNKNOWN = -1;
export const EMPTY = 0;
export const FILLED = 1;
export type Tri = typeof UNKNOWN | typeof EMPTY | typeof FILLED;

export interface Puzzle {
  id: string;
  width: number;
  height: number;
  /** solution[row][col] === true means the cell is filled */
  solution: boolean[][];
  /** colour of each filled cell for the finale (null for empty cells) */
  colors: (string | null)[][];
  rowClues: Clue[];
  colClues: Clue[];
}

/** Run lengths of filled cells. An empty line has clue []. */
export function lineClue(line: readonly boolean[]): Clue {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v) run++;
    else if (run) {
      out.push(run);
      run = 0;
    }
  }
  if (run) out.push(run);
  return out;
}

export function column<T>(grid: readonly (readonly T[])[], c: number): T[] {
  return grid.map((row) => row[c]);
}

/**
 * Builds a puzzle from ASCII art. '.' is an empty cell, any other character
 * is a filled cell whose colour is taken from the palette.
 */
export function parsePicture(id: string, rows: readonly string[], palette: Readonly<Record<string, string>>): Puzzle {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  if (!height || !width) throw new Error(`${id}: empty picture`);
  const solution: boolean[][] = [];
  const colors: (string | null)[][] = [];
  rows.forEach((row, r) => {
    if (row.length !== width) throw new Error(`${id}: row ${r} has length ${row.length}, expected ${width}`);
    solution.push([...row].map((ch) => ch !== '.'));
    colors.push(
      [...row].map((ch) => {
        if (ch === '.') return null;
        const color = palette[ch];
        if (!color) throw new Error(`${id}: no palette colour for '${ch}'`);
        return color;
      }),
    );
  });
  return {
    id,
    width,
    height,
    solution,
    colors,
    rowClues: solution.map(lineClue),
    colClues: Array.from({ length: width }, (_, c) => lineClue(column(solution, c))),
  };
}

/** The player has solved the puzzle when filled cells match exactly (crosses don't matter). */
export function isSolved(filled: readonly (readonly boolean[])[], solution: readonly (readonly boolean[])[]): boolean {
  return solution.every((row, r) => row.every((v, c) => v === filled[r][c]));
}

/** A line is "done" when its filled cells produce exactly its clue. */
export function lineMatches(line: readonly boolean[], clue: Clue): boolean {
  const got = lineClue(line);
  return got.length === clue.length && got.every((v, i) => v === clue[i]);
}

/**
 * Solves a single line: returns the line with every cell that is forced by
 * the clue and the already-known cells, or null on contradiction.
 * Dynamic programming over (position, block index), O(n * k * maxBlock).
 */
export function solveLine(clue: Clue, line: readonly Tri[]): Tri[] | null {
  const n = line.length;
  const k = clue.length;
  const canFill = new Array<boolean>(n).fill(false);
  const canEmpty = new Array<boolean>(n).fill(false);
  const memo = new Map<number, boolean>();

  const fits = (i: number, j: number): boolean => {
    const key = i * (k + 1) + j;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;
    let ok = false;
    if (j === k) {
      ok = true;
      for (let x = i; x < n; x++) if (line[x] === FILLED) ok = false;
      if (ok) for (let x = i; x < n; x++) canEmpty[x] = true;
    } else if (i < n) {
      // Option 1: cell i is empty.
      if (line[i] !== FILLED && fits(i + 1, j)) {
        ok = true;
        canEmpty[i] = true;
      }
      // Option 2: block j starts at i.
      const len = clue[j];
      const end = i + len;
      if (end <= n) {
        let blockOk = true;
        for (let x = i; x < end; x++) if (line[x] === EMPTY) blockOk = false;
        if (blockOk && end < n && line[end] === FILLED) blockOk = false;
        if (blockOk && fits(end < n ? end + 1 : end, j + 1)) {
          ok = true;
          for (let x = i; x < end; x++) canFill[x] = true;
          if (end < n) canEmpty[end] = true;
        }
      }
    }
    memo.set(key, ok);
    return ok;
  };

  if (!fits(0, 0)) return null;
  return line.map((v, x) => (canFill[x] && !canEmpty[x] ? FILLED : !canFill[x] && canEmpty[x] ? EMPTY : v)) as Tri[];
}

export interface SolveResult {
  grid: Tri[][];
  /** every cell determined */
  complete: boolean;
  contradiction: boolean;
}

/**
 * Line-by-line logical solver (no guessing). If it completes the grid, the
 * puzzle has exactly one solution and a human can solve it without guessing.
 */
export function solveByLines(rowClues: readonly Clue[], colClues: readonly Clue[]): SolveResult {
  const h = rowClues.length;
  const w = colClues.length;
  const grid: Tri[][] = Array.from({ length: h }, () => new Array<Tri>(w).fill(UNKNOWN));
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < h; r++) {
      const next = solveLine(rowClues[r], grid[r]);
      if (!next) return { grid, complete: false, contradiction: true };
      for (let c = 0; c < w; c++)
        if (next[c] !== grid[r][c]) {
          grid[r][c] = next[c];
          changed = true;
        }
    }
    for (let c = 0; c < w; c++) {
      const next = solveLine(colClues[c], column(grid, c));
      if (!next) return { grid, complete: false, contradiction: true };
      for (let r = 0; r < h; r++)
        if (next[r] !== grid[r][c]) {
          grid[r][c] = next[r];
          changed = true;
        }
    }
  }
  return { grid, complete: grid.every((row) => row.every((v) => v !== UNKNOWN)), contradiction: false };
}
