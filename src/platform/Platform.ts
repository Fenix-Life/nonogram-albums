/**
 * Everything the game needs from the hosting platform. The game talks only to
 * this interface, so it runs the same on Yandex Games, GitHub Pages and file://.
 */
export interface Platform {
  readonly name: 'yandex' | 'local';
  /** 'ru' | 'en' | ... */
  readonly lang: string;
  /** Call once the first screen is visible and interactive (Yandex LoadingAPI.ready). */
  ready(): void;
  /** Active play started / stopped (Yandex GameplayAPI). Stop on menus, pauses and ads. */
  gameplayStart(): void;
  gameplayStop(): void;
  loadData(): Promise<SaveData | null>;
  saveData(data: SaveData): Promise<void>;
  /** Fullscreen ad between levels. Resolves when it closed (or failed). */
  showInterstitial(): Promise<void>;
  /** Rewarded video. Resolves true if the player earned the reward. */
  showRewarded(): Promise<boolean>;
  /** Called by the platform when the game must pause/resume (ads, platform overlays). */
  onPauseChange(cb: (paused: boolean) => void): void;
}

export interface SaveData {
  v: 1;
  /** level id -> best result */
  completed: Record<string, { mistakes: number; hints: number }>;
  /** level id -> serialized marks of an unfinished level */
  progress: Record<string, string>;
  sound: boolean;
  forgiving: boolean;
}

export function emptySave(): SaveData {
  return { v: 1, completed: {}, progress: {}, sound: true, forgiving: true };
}

/** Accepts anything (old versions, corrupted data) and returns a valid save. */
export function normalizeSave(raw: unknown): SaveData {
  const base = emptySave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  return {
    v: 1,
    completed: r.completed && typeof r.completed === 'object' ? r.completed : {},
    progress: r.progress && typeof r.progress === 'object' ? r.progress : {},
    sound: typeof r.sound === 'boolean' ? r.sound : base.sound,
    forgiving: typeof r.forgiving === 'boolean' ? r.forgiving : base.forgiving,
  };
}

export const STORAGE_KEY = 'nonogram-albums:save';

export function readLocal(): SaveData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeSave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function writeLocal(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Private mode / quota: the game keeps working, the save is just lost.
  }
}
