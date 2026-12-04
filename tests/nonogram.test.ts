import { describe, expect, it } from 'vitest';
import { EMPTY, FILLED, UNKNOWN, isSolved, lineClue, lineMatches, parsePicture, solveByLines, solveLine } from '../src/core/nonogram';

const t = true;
const f = false;

describe('lineClue', () => {
  it('counts runs', () => {
    expect(lineClue([t, t, f, t, f, f, t, t, t])).toEqual([2, 1, 3]);
  });
  it('empty line gives []', () => {
    expect(lineClue([f, f, f])).toEqual([]);
  });
});

describe('parsePicture', () => {
  it('builds clues and colours', () => {
    const p = parsePicture('x', ['#.', '##'], { '#': '#000' });
    expect(p.rowClues).toEqual([[1], [2]]);
    expect(p.colClues).toEqual([[2], [1]]);
    expect(p.colors[0]).toEqual(['#000', null]);
  });
  it('rejects ragged rows and unknown colours', () => {
    expect(() => parsePicture('x', ['#.', '#'], { '#': '#000' })).toThrow();
    expect(() => parsePicture('x', ['A'], {})).toThrow();
  });
});

describe('solveLine', () => {
  const U = UNKNOWN;
  it('overlap rule', () => {
    expect(solveLine([3], [U, U, U, U, U])).toEqual([U, U, FILLED, U, U]);
  });
  it('full line', () => {
    expect(solveLine([1, 1], [U, U, U])).toEqual([FILLED, EMPTY, FILLED]);
  });
  it('empty clue empties the line', () => {
    expect(solveLine([], [U, U])).toEqual([EMPTY, EMPTY]);
  });
  it('uses known cells', () => {
    expect(solveLine([2], [U, U, U, FILLED, U])).toEqual([EMPTY, EMPTY, U, FILLED, U]);
  });
  it('detects contradictions', () => {
    expect(solveLine([3], [U, EMPTY, U, U, U])).toEqual([EMPTY, EMPTY, FILLED, FILLED, FILLED]);
    expect(solveLine([3], [U, EMPTY, U, EMPTY, U])).toBeNull();
  });
});

describe('solveByLines', () => {
  it('reports ambiguous puzzles as incomplete', () => {
    // A diagonal 2x2 has two solutions.
    const res = solveByLines([[1], [1]], [[1], [1]]);
    expect(res.complete).toBe(false);
  });
});

describe('isSolved / lineMatches', () => {
  it('compares filled cells only', () => {
    expect(isSolved([[t, f]], [[t, f]])).toBe(true);
    expect(isSolved([[t, t]], [[t, f]])).toBe(false);
    expect(lineMatches([t, f, t], [1, 1])).toBe(true);
    expect(lineMatches([t, t, f], [1, 1])).toBe(false);
  });
});
