import { describe, expect, it } from 'vitest';
import { Game, Mark } from '../src/core/game';
import { parsePicture } from '../src/core/nonogram';

const puzzle = parsePicture('t', ['#.', '##'], { '#': '#000' });

describe('Game', () => {
  it('solves by filling the right cells', () => {
    const g = new Game(puzzle);
    g.set(0, 0, Mark.Filled);
    g.set(1, 0, Mark.Filled);
    const res = g.set(1, 1, Mark.Filled);
    expect(res.solved).toBe(true);
  });

  it('forgiving mode turns a wrong fill into a cross and counts it', () => {
    const g = new Game(puzzle, true);
    const res = g.set(0, 1, Mark.Filled);
    expect(res.mistake).toBe(true);
    expect(g.marks[0][1]).toBe(Mark.Crossed);
    expect(g.mistakes).toBe(1);
  });

  it('classic mode lets the player fill wrong cells', () => {
    const g = new Game(puzzle, false);
    g.set(0, 1, Mark.Filled);
    expect(g.marks[0][1]).toBe(Mark.Filled);
    expect(g.solved).toBe(false);
  });

  it('a fill drag does not paint over crosses', () => {
    const g = new Game(puzzle, false);
    g.set(0, 0, Mark.Crossed);
    expect(g.set(0, 0, Mark.Filled).changed).toBe(false);
  });

  it('targetFor toggles', () => {
    const g = new Game(puzzle);
    expect(g.targetFor(0, 0, 'fill')).toBe(Mark.Filled);
    g.set(0, 0, Mark.Filled);
    expect(g.targetFor(0, 0, 'fill')).toBe(Mark.Empty);
    expect(new Game(puzzle).targetFor(0, 1, 'cross')).toBe(Mark.Crossed);
  });

  it('hint fixes one cell at a time until solved', () => {
    const g = new Game(puzzle, false);
    g.set(0, 1, Mark.Filled); // wrong
    let n = 0;
    while (g.hint()) n++;
    expect(g.solved).toBe(true);
    expect(n).toBe(4);
  });

  it('serializes and restores', () => {
    const g = new Game(puzzle);
    g.set(0, 0, Mark.Filled);
    g.set(0, 1, Mark.Crossed);
    const restored = new Game(puzzle, true, g.serialize());
    expect(restored.marks).toEqual(g.marks);
  });

  it('auto-crosses the rest of a finished row and column', () => {
    const p = parsePicture('a', ['#..', '...', '...'], { '#': '#000' });
    const g = new Game(p);
    g.set(0, 0, Mark.Filled);
    expect(g.marks[0]).toEqual([Mark.Filled, Mark.Crossed, Mark.Crossed]);
    expect(g.marks.map((row) => row[0])).toEqual([Mark.Filled, Mark.Crossed, Mark.Crossed]);
    expect(g.marks[1][1]).toBe(Mark.Empty);
  });

  it('does not auto-cross an unfinished line', () => {
    const p = parsePicture('b', ['##.', '...', '...'], { '#': '#000' });
    const g = new Game(p);
    g.set(0, 0, Mark.Filled);
    expect(g.marks[0][2]).toBe(Mark.Empty);
  });

  it('auto-cross can be turned off', () => {
    const p = parsePicture('c', ['#..', '...', '...'], { '#': '#000' });
    const g = new Game(p);
    g.autoCrossEnabled = false;
    g.set(0, 0, Mark.Filled);
    expect(g.marks[0][1]).toBe(Mark.Empty);
  });

  it('reports finished lines', () => {
    const g = new Game(puzzle);
    g.set(0, 0, Mark.Filled);
    expect(g.rowDone(0)).toBe(true);
    expect(g.colDone(0)).toBe(false);
  });
});
