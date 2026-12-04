import { describe, expect, it } from 'vitest';
import { ALBUMS } from '../src/core/levels';
import { FILLED, solveByLines } from '../src/core/nonogram';

describe('levels', () => {
  const all = ALBUMS.flatMap((a) => a.levels);

  it('have unique ids', () => {
    const ids = all.map((l) => l.puzzle.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('ids are ASCII (they become save keys)', () => {
    for (const l of all) expect(l.puzzle.id).toMatch(/^[a-z0-9-]+$/);
  });

  for (const level of all) {
    it(`${level.puzzle.id} is square and solvable by line logic with a unique answer`, () => {
      const p = level.puzzle;
      expect(p.width).toBe(p.height);
      const res = solveByLines(p.rowClues, p.colClues);
      expect(res.contradiction).toBe(false);
      expect(res.complete).toBe(true);
      const solved = res.grid.map((row) => row.map((v) => v === FILLED));
      expect(solved).toEqual(p.solution);
    });
  }
});
