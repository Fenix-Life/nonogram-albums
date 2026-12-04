import { Game, Mark, type MoveResult, type Tool } from '../core/game';

const COLORS = {
  bg: '#fffdf8',
  clueBg: '#f3ecdf',
  clueText: '#3b3f46',
  clueDone: '#b9b2a6',
  grid: '#d8d0c2',
  gridBold: '#8f877a',
  filled: '#34404d',
  cross: '#9a8f80',
  highlight: 'rgba(242, 194, 48, 0.18)',
};

const CLUE_SCALE = 0.62; // clue cell size relative to a grid cell

interface Layout {
  cell: number;
  /** top-left of the grid (not the clues), CSS px */
  gx: number;
  gy: number;
  clueCols: number;
  clueRows: number;
}

/**
 * Canvas renderer + pointer input for one puzzle. Tap or drag to paint a line;
 * drags lock to the row/column they start moving along. Right mouse button = cross.
 */
export class BoardView {
  readonly canvas = document.createElement('canvas');
  tool: Tool = 'fill';
  /** 0..1 progress of the colour reveal after solving; null while playing */
  private finale: number | null = null;
  private layout: Layout = { cell: 0, gx: 0, gy: 0, clueCols: 1, clueRows: 1 };
  private drag: { r: number; c: number; target: Mark; axis: 'r' | 'c' | null } | null = null;
  private hot: { r: number; c: number } | null = null;
  private readonly ro: ResizeObserver;
  private locked = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly game: Game,
    private readonly onMove: (res: MoveResult, target: Mark) => void,
  ) {
    const p = game.puzzle;
    this.layout.clueCols = Math.max(1, ...p.rowClues.map((c) => c.length));
    this.layout.clueRows = Math.max(1, ...p.colClues.map((c) => c.length));
    this.canvas.className = 'board';
    this.canvas.dataset.testid = 'board';
    host.append(this.canvas);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onUp);
    this.canvas.addEventListener('pointercancel', this.onUp);
    this.canvas.addEventListener('pointerleave', () => {
      this.hot = null;
      this.draw();
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.resize();
  }

  destroy(): void {
    this.ro.disconnect();
    this.canvas.remove();
  }

  /** Stop accepting input (solved, ad playing). */
  setLocked(v: boolean): void {
    this.locked = v;
    if (v) this.drag = null;
  }

  /** Centre of a cell in client (viewport) coordinates. Used by e2e tests. */
  cellClientPoint(r: number, c: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const { gx, gy, cell } = this.layout;
    return { x: rect.left + gx + (c + 0.5) * cell, y: rect.top + gy + (r + 0.5) * cell };
  }

  playFinale(ms = 1400): Promise<void> {
    this.setLocked(true);
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now: number) => {
        this.finale = Math.min(1, (now - start) / ms);
        this.draw();
        if (this.finale < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  resize(): void {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    const { width, height } = this.game.puzzle;
    const { clueCols, clueRows } = this.layout;
    const cell = Math.floor(Math.min(w / (width + clueCols * CLUE_SCALE), h / (height + clueRows * CLUE_SCALE), 64));
    const totalW = cell * (width + clueCols * CLUE_SCALE);
    const totalH = cell * (height + clueRows * CLUE_SCALE);
    this.layout.cell = cell;
    this.layout.gx = Math.round((w - totalW) / 2 + cell * clueCols * CLUE_SCALE);
    this.layout.gy = Math.round((h - totalH) / 2 + cell * clueRows * CLUE_SCALE);
    this.draw();
  }

  draw(): void {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;
    const dpr = this.canvas.width / (this.host.clientWidth || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const { width, height, rowClues, colClues, colors } = this.game.puzzle;
    const { cell, gx, gy, clueCols, clueRows } = this.layout;
    const cw = cell * CLUE_SCALE;
    const gridW = cell * width;
    const gridH = cell * height;
    const f = this.finale;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Clue panels fade out during the finale.
    const clueAlpha = f === null ? 1 : Math.max(0, 1 - f * 2);
    if (clueAlpha > 0) {
      ctx.globalAlpha = clueAlpha;
      ctx.fillStyle = COLORS.clueBg;
      ctx.fillRect(gx - cw * clueCols, gy, cw * clueCols, gridH);
      ctx.fillRect(gx, gy - cw * clueRows, gridW, cw * clueRows);
      if (this.hot && f === null) {
        ctx.fillStyle = COLORS.highlight;
        ctx.fillRect(gx - cw * clueCols, gy + this.hot.r * cell, cw * clueCols + gridW, cell);
        ctx.fillRect(gx + this.hot.c * cell, gy - cw * clueRows, cell, cw * clueRows + gridH);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${Math.max(9, Math.floor(cw * 0.72))}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      rowClues.forEach((clue, r) => {
        ctx.fillStyle = this.game.rowDone(r) ? COLORS.clueDone : COLORS.clueText;
        const nums = clue.length ? clue : [0];
        nums.forEach((n, i) => {
          const x = gx - cw * (nums.length - i) + cw / 2;
          ctx.fillText(String(n), x, gy + r * cell + cell / 2);
        });
      });
      colClues.forEach((clue, c) => {
        ctx.fillStyle = this.game.colDone(c) ? COLORS.clueDone : COLORS.clueText;
        const nums = clue.length ? clue : [0];
        nums.forEach((n, i) => {
          const y = gy - cw * (nums.length - i) + cw / 2;
          ctx.fillText(String(n), gx + c * cell + cell / 2, y);
        });
      });
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(gx, gy, gridW, gridH);

    // Cells. During the finale a diagonal wave turns dark cells into the picture's colours.
    const diag = width + height;
    for (let r = 0; r < height; r++)
      for (let c = 0; c < width; c++) {
        const m = this.game.marks[r][c];
        const x = gx + c * cell;
        const y = gy + r * cell;
        const revealed = f !== null && (r + c) / diag < f * 1.3 - 0.15;
        if (m === Mark.Filled) {
          ctx.fillStyle = revealed ? (colors[r][c] ?? COLORS.filled) : COLORS.filled;
          const pad = revealed ? 0 : Math.max(1, cell * 0.06);
          ctx.fillRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2);
        } else if (m === Mark.Crossed && !revealed) {
          ctx.strokeStyle = COLORS.cross;
          ctx.lineWidth = Math.max(1.5, cell * 0.07);
          const p = cell * 0.3;
          ctx.beginPath();
          ctx.moveTo(x + p, y + p);
          ctx.lineTo(x + cell - p, y + cell - p);
          ctx.moveTo(x + cell - p, y + p);
          ctx.lineTo(x + p, y + cell - p);
          ctx.stroke();
        }
      }

    // Grid lines, every 5th bold. Fade out in the finale.
    const gridAlpha = f === null ? 1 : Math.max(0, 1 - f * 1.5);
    if (gridAlpha > 0) {
      ctx.globalAlpha = gridAlpha;
      for (let i = 0; i <= width; i++) this.line(ctx, gx + i * cell, gy, gx + i * cell, gy + gridH, i % 5 === 0 || i === width);
      for (let i = 0; i <= height; i++) this.line(ctx, gx, gy + i * cell, gx + gridW, gy + i * cell, i % 5 === 0 || i === height);
      ctx.globalAlpha = 1;
    }
  }

  private line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, bold: boolean): void {
    ctx.strokeStyle = bold ? COLORS.gridBold : COLORS.grid;
    ctx.lineWidth = bold ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(x1) + 0.5, Math.round(y1) + 0.5);
    ctx.lineTo(Math.round(x2) + 0.5, Math.round(y2) + 0.5);
    ctx.stroke();
  }

  private cellAt(e: PointerEvent): { r: number; c: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const { gx, gy, cell } = this.layout;
    const c = Math.floor((e.clientX - rect.left - gx) / cell);
    const r = Math.floor((e.clientY - rect.top - gy) / cell);
    const { width, height } = this.game.puzzle;
    return r >= 0 && c >= 0 && r < height && c < width ? { r, c } : null;
  }

  private apply(r: number, c: number, target: Mark): void {
    const res = this.game.set(r, c, target);
    if (res.changed) {
      this.draw();
      this.onMove(res, target);
    }
  }

  private onDown = (e: PointerEvent): void => {
    if (this.locked) return;
    const hit = this.cellAt(e);
    if (!hit) return;
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const tool: Tool = e.button === 2 ? 'cross' : this.tool;
    const target = this.game.targetFor(hit.r, hit.c, tool);
    this.drag = { ...hit, target, axis: null };
    this.hot = hit;
    this.apply(hit.r, hit.c, target);
  };

  private onPointerMove = (e: PointerEvent): void => {
    const hit = this.cellAt(e);
    if (!this.drag) {
      if (e.pointerType === 'mouse' && (hit?.r !== this.hot?.r || hit?.c !== this.hot?.c)) {
        this.hot = hit;
        this.draw();
      }
      return;
    }
    if (!hit || this.locked) return;
    const d = this.drag;
    if (!d.axis && (hit.r !== d.r || hit.c !== d.c)) d.axis = hit.r === d.r ? 'r' : hit.c === d.c ? 'c' : Math.abs(hit.r - d.r) < Math.abs(hit.c - d.c) ? 'r' : 'c';
    const r = d.axis === 'r' ? d.r : hit.r;
    const c = d.axis === 'c' ? d.c : hit.c;
    this.hot = { r, c };
    // Fill every cell between the start and the pointer so fast swipes don't skip cells.
    if (d.axis === 'r') for (let x = Math.min(d.c, c); x <= Math.max(d.c, c); x++) this.apply(r, x, d.target);
    else if (d.axis === 'c') for (let y = Math.min(d.r, r); y <= Math.max(d.r, r); y++) this.apply(y, c, d.target);
    this.draw();
  };

  private onUp = (e: PointerEvent): void => {
    this.drag = null;
    if (e.pointerType !== 'mouse') this.hot = null;
    this.draw();
  };
}
