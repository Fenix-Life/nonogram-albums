import { Sound } from '../audio';
import { Game, Mark } from '../core/game';
import { ALBUMS, findLevel, type Album } from '../core/levels';
import type { Puzzle } from '../core/nonogram';
import { getLang, t } from '../i18n';
import { emptySave, type Platform, type SaveData } from '../platform/Platform';
import { BoardView } from './board';

/** Show an interstitial after every N solved levels (Yandex also applies its own limits). */
const INTERSTITIAL_EVERY = 2;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { testid?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const { testid, ...rest } = props;
  const el = Object.assign(document.createElement(tag), rest);
  if (testid) el.dataset.testid = testid;
  el.append(...children);
  return el;
}

function preview(puzzle: Puzzle, coloured: boolean): HTMLCanvasElement {
  const px = 6;
  const c = h('canvas', { className: 'preview', width: puzzle.width * px, height: puzzle.height * px });
  const ctx = c.getContext('2d');
  if (ctx && coloured)
    puzzle.colors.forEach((row, r) =>
      row.forEach((col, x) => {
        if (!col) return;
        ctx.fillStyle = col;
        ctx.fillRect(x * px, r * px, px, px);
      }),
    );
  return c;
}

export class App {
  private save: SaveData = emptySave();
  private sound = new Sound(true);
  private board: BoardView | null = null;
  private game: Game | null = null;
  private solvedThisSession = 0;
  private saveTimer = 0;
  private inGameplay = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly platform: Platform,
  ) {}

  async start(): Promise<void> {
    this.save = (await this.platform.loadData()) ?? emptySave();
    this.sound.setEnabled(this.save.sound);

    // Moderation: no sound while the tab is hidden/minimized or an ad is shown.
    document.addEventListener('visibilitychange', () => {
      this.sound.setHidden(document.hidden);
      if (document.hidden) this.stopGameplay();
      else if (this.game && !this.game.solved) this.startGameplay();
    });
    this.platform.onPauseChange((paused) => {
      this.sound.setAdPaused(paused);
      this.board?.setLocked(paused || !!this.game?.solved);
      if (paused) this.stopGameplay();
      else if (this.game && !this.game.solved) this.startGameplay();
    });
    window.addEventListener('pointerdown', () => this.sound.unlock(), { once: true, capture: true });

    this.showHome();
    this.platform.ready();
  }

  // ---------- screens ----------

  private screen(...children: Node[]): void {
    this.board?.destroy();
    this.board = null;
    this.game = null;
    this.stopGameplay();
    this.root.replaceChildren(...children);
  }

  private header(title: string, onBack?: () => void, extra: Node[] = []): HTMLElement {
    const back = onBack ? h('button', { className: 'icon-btn', ariaLabel: t('back'), onclick: onBack, testid: 'back' }, '‹') : h('span', { className: 'icon-btn spacer' });
    const sound = h('button', {
      className: 'icon-btn',
      testid: 'sound',
      ariaLabel: this.save.sound ? t('soundOn') : t('soundOff'),
      onclick: () => {
        this.save.sound = !this.save.sound;
        this.sound.setEnabled(this.save.sound);
        sound.textContent = this.save.sound ? '🔊' : '🔇';
        this.persist(true);
      },
    }, this.save.sound ? '🔊' : '🔇');
    return h('header', { className: 'bar' }, back, h('h1', {}, title), ...extra, sound);
  }

  showHome(): void {
    const lang = getLang();
    const cards = ALBUMS.map((album) => {
      const done = album.levels.filter((l) => this.save.completed[l.puzzle.id]).length;
      return h(
        'button',
        { className: 'album-card', testid: `album-${album.id}`, onclick: () => this.showAlbum(album) },
        h('span', { className: 'album-title' }, album.title[lang]),
        h('span', { className: 'album-progress' }, `${done} / ${album.levels.length}`),
      );
    });
    this.screen(this.header(t('title')), h('main', { className: 'albums' }, ...cards));
  }

  showAlbum(album: Album): void {
    const lang = getLang();
    const tiles = album.levels.map((level, i) => {
      const id = level.puzzle.id;
      const done = !!this.save.completed[id];
      const open = i === 0 || !!this.save.completed[album.levels[i - 1].puzzle.id];
      return h(
        'button',
        {
          className: `level-tile${done ? ' done' : ''}${open ? '' : ' locked'}`,
          testid: `level-${id}`,
          disabled: !open,
          title: open ? '' : t('locked'),
          onclick: () => this.showGame(id),
        },
        done ? preview(level.puzzle, true) : h('span', { className: 'tile-q' }, open ? '?' : '🔒'),
        h('span', { className: 'tile-label' }, done ? level.title[lang] : `${level.puzzle.width}×${level.puzzle.height}`),
      );
    });
    this.screen(this.header(album.title[lang], () => this.showHome()), h('main', { className: 'levels' }, ...tiles));
  }

  showGame(levelId: string): void {
    const found = findLevel(levelId);
    if (!found) return this.showHome();
    const { album, index, level } = found;

    const mistakes = h('span', { className: 'mistakes', testid: 'mistakes' });
    const boardHost = h('div', { className: 'board-host' });
    const toolFill = h('button', { className: 'tool active', testid: 'tool-fill' }, h('span', { className: 'swatch' }), t('fill'));
    const toolCross = h('button', { className: 'tool', testid: 'tool-cross' }, '✕ ', t('cross'));
    const hintBtn = h('button', { className: 'tool', testid: 'hint' }, '💡 ', t('hint'));
    const footer = h('footer', { className: 'tools' }, toolFill, toolCross, hintBtn);

    this.screen(this.header(`${level.puzzle.width}×${level.puzzle.height}`, () => this.showAlbum(album), [mistakes]), h('main', { className: 'game' }, boardHost), footer);

    const game = new Game(level.puzzle, this.save.forgiving, this.save.progress[levelId]);
    const updateMistakes = () => {
      mistakes.textContent = game.mistakes ? `${t('mistakes')}: ${game.mistakes}` : '';
    };
    const board = new BoardView(boardHost, game, (res, target) => {
      this.sound.play(res.mistake ? 'mistake' : target === Mark.Filled ? 'fill' : target === Mark.Crossed ? 'cross' : 'erase');
      updateMistakes();
      if (res.solved) void this.onSolved(album, index);
      else {
        this.save.progress[levelId] = game.serialize();
        this.persist();
      }
    });
    this.game = game;
    this.board = board;

    const setTool = (tool: 'fill' | 'cross') => {
      board.tool = tool;
      toolFill.classList.toggle('active', tool === 'fill');
      toolCross.classList.toggle('active', tool === 'cross');
    };
    toolFill.onclick = () => setTool('fill');
    toolCross.onclick = () => setTool('cross');
    hintBtn.onclick = async () => {
      if (game.solved) return;
      hintBtn.disabled = true;
      this.stopGameplay();
      const ok = await this.platform.showRewarded();
      hintBtn.disabled = false;
      if (!ok || this.game !== game) return;
      this.startGameplay();
      game.hint();
      board.draw();
      if (game.solved) void this.onSolved(album, index);
      else {
        this.save.progress[levelId] = game.serialize();
        this.persist();
      }
    };

    if (game.solved) void this.onSolved(album, index);
    else this.startGameplay();
  }

  private async onSolved(album: Album, index: number): Promise<void> {
    const game = this.game;
    const board = this.board;
    if (!game || !board) return;
    const level = album.levels[index];
    const id = level.puzzle.id;
    this.stopGameplay();
    this.sound.play('win');
    const prev = this.save.completed[id];
    if (!prev || game.mistakes < prev.mistakes) this.save.completed[id] = { mistakes: game.mistakes, hints: game.hintsUsed };
    delete this.save.progress[id];
    this.persist(true);
    this.solvedThisSession++;

    await board.playFinale();
    if (this.board !== board) return;

    const lang = getLang();
    const next = album.levels[index + 1];
    const goNext = async () => {
      if (this.solvedThisSession % INTERSTITIAL_EVERY === 0) await this.platform.showInterstitial();
      if (next) this.showGame(next.puzzle.id);
      else this.showAlbum(album);
    };
    const panel = h(
      'div',
      { className: 'solved-panel', testid: 'solved' },
      h('div', { className: 'solved-title' }, next ? t('solved') : t('albumDone')),
      h('div', { className: 'solved-name' }, level.title[lang]),
      h(
        'div',
        { className: 'solved-actions' },
        h('button', { className: 'btn secondary', testid: 'to-album', onclick: () => this.showAlbum(album) }, t('toAlbum')),
        h('button', { className: 'btn', testid: 'next', onclick: goNext }, next ? t('next') : t('toAlbum')),
      ),
    );
    this.root.querySelector('main.game')?.append(panel);
    this.root.querySelector('footer.tools')?.classList.add('hidden');
  }

  // ---------- platform plumbing ----------

  private startGameplay(): void {
    if (this.inGameplay || document.hidden) return;
    this.inGameplay = true;
    this.platform.gameplayStart();
  }

  private stopGameplay(): void {
    if (!this.inGameplay) return;
    this.inGameplay = false;
    this.platform.gameplayStop();
  }

  /** Debounced save; `now` for important moments (level solved, settings). */
  private persist(now = false): void {
    clearTimeout(this.saveTimer);
    const run = () => void this.platform.saveData(this.save);
    if (now) run();
    else this.saveTimer = window.setTimeout(run, 400);
  }

  // ---------- test hooks (only with ?test=1 or in dev) ----------

  debugApi() {
    return {
      platform: this.platform.name,
      cellPoint: (r: number, c: number) => this.board?.cellClientPoint(r, c) ?? null,
      solution: () => this.game?.puzzle.solution ?? null,
      soundAudible: () => this.sound.audible,
      solvedCount: () => Object.keys(this.save.completed).length,
    };
  }
}
