import { describe, expect, it } from 'vitest';
import { emptySave, normalizeSave } from '../src/platform/Platform';

describe('normalizeSave', () => {
  it('returns defaults for garbage', () => {
    expect(normalizeSave(null)).toEqual(emptySave());
    expect(normalizeSave('x')).toEqual(emptySave());
  });
  it('keeps known fields', () => {
    const s = normalizeSave({ completed: { a: { mistakes: 1, hints: 0 } }, sound: false, junk: 1 });
    expect(s.completed.a.mistakes).toBe(1);
    expect(s.sound).toBe(false);
    expect(s.forgiving).toBe(true);
    expect('junk' in s).toBe(false);
  });
});
