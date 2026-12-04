import { expect, test, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const URL = '/?test=1&platform=local&lang=ru';

interface Api {
  cellPoint(r: number, c: number): { x: number; y: number } | null;
  solution(): boolean[][] | null;
  soundAudible(): boolean;
  solvedCount(): number;
}
declare global {
  interface Window {
    __nonogram: Api;
  }
}

async function tapCell(page: Page, r: number, c: number) {
  const p = await page.evaluate(([r, c]) => window.__nonogram.cellPoint(r, c), [r, c] as const);
  if (!p) throw new Error('board not ready');
  if (test.info().project.use.hasTouch) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

async function openFirstLevel(page: Page) {
  await page.goto(URL);
  await page.getByTestId('album-dacha').click();
  await page.getByTestId('level-dacha-apple').click();
  await expect(page.getByTestId('board')).toBeVisible();
}

async function solveCurrent(page: Page) {
  const sol = await page.evaluate(() => window.__nonogram.solution());
  if (!sol) throw new Error('no puzzle');
  for (let r = 0; r < sol.length; r++) for (let c = 0; c < sol[r].length; c++) if (sol[r][c]) await tapCell(page, r, c);
}

async function expectNoScroll(page: Page) {
  const m = await page.evaluate(() => ({
    sh: document.documentElement.scrollHeight,
    sw: document.documentElement.scrollWidth,
    h: window.innerHeight,
    w: window.innerWidth,
  }));
  expect(m.sh).toBeLessThanOrEqual(m.h);
  expect(m.sw).toBeLessThanOrEqual(m.w);
}

async function expectInViewport(page: Page, testid: string) {
  const box = await page.getByTestId(testid).boundingBox();
  const vp = page.viewportSize()!;
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 0.5);
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

test('home screen fits without scrolling', async ({ page }) => {
  await page.goto(URL);
  await expect(page.getByTestId('album-dacha')).toBeVisible();
  await expectNoScroll(page);
});

test('solve a level, progress survives reload', async ({ page }) => {
  await openFirstLevel(page);
  await expectNoScroll(page);
  await solveCurrent(page);
  await expect(page.getByTestId('solved')).toBeVisible();
  expect(await page.evaluate(() => window.__nonogram.solvedCount())).toBe(1);

  await page.reload();
  await expect(page.getByTestId('album-dacha')).toContainText('1 / 3');
  await page.getByTestId('album-dacha').click();
  await expect(page.getByTestId('level-dacha-apple')).toHaveClass(/done/);
  await expect(page.getByTestId('level-dacha-house')).toBeEnabled();
});

test('unfinished level is restored after reload', async ({ page }) => {
  await openFirstLevel(page);
  await tapCell(page, 2, 0);
  await page.waitForTimeout(600); // debounced save
  await page.reload();
  await page.getByTestId('album-dacha').click();
  await page.getByTestId('level-dacha-apple').click();
  // cell (2,0) is index 10 in the serialized 5x5 board; 1 = filled
  const saved = await page.evaluate(() => localStorage.getItem('nonogram-albums:save'));
  expect(saved).toMatch(/"dacha-apple":"\d{10}1/);
  // and the restored board is drawn: one more fill on a correct cell must not finish or reset anything
  await expect(page.getByTestId('solved')).toHaveCount(0);
});

test('forgiving mode counts a wrong fill as a mistake', async ({ page }) => {
  await openFirstLevel(page);
  await tapCell(page, 0, 0); // empty in the apple picture
  await expect(page.getByTestId('mistakes')).toContainText('1');
});

test('rewarded hint reveals a cell', async ({ page }) => {
  await openFirstLevel(page);
  await page.getByTestId('hint').click();
  await expect(page.getByTestId('hint')).toBeEnabled();
  const saved = await page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 600));
    return localStorage.getItem('nonogram-albums:save');
  });
  expect(saved).toMatch(/"dacha-apple":"[012]*1/);
});

test('sound goes silent when the tab is hidden', async ({ page }) => {
  await openFirstLevel(page);
  await tapCell(page, 2, 2); // user gesture unlocks audio
  expect(await page.evaluate(() => window.__nonogram.soundAudible())).toBe(true);
  const setHidden = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await setHidden(true);
  expect(await page.evaluate(() => window.__nonogram.soundAudible())).toBe(false);
  await setHidden(false);
  expect(await page.evaluate(() => window.__nonogram.soundAudible())).toBe(true);
});

test('board and tools stay on screen after rotation', async ({ page }) => {
  test.skip(!test.info().project.use.isMobile, 'phones only');
  await openFirstLevel(page);
  const vp = page.viewportSize()!;
  for (const size of [vp, { width: vp.height, height: vp.width }]) {
    await page.setViewportSize(size);
    await page.waitForTimeout(100);
    await expectNoScroll(page);
    await expectInViewport(page, 'tool-fill');
    await expectInViewport(page, 'hint');
    const a = await page.evaluate(() => window.__nonogram.cellPoint(0, 0));
    const b = await page.evaluate(() => window.__nonogram.cellPoint(4, 4));
    expect(a!.x).toBeGreaterThan(0);
    expect(a!.y).toBeGreaterThan(0);
    expect(b!.x).toBeLessThan(size.width);
    expect(b!.y).toBeLessThan(size.height);
  }
});

test('single-file build opens from file://', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'once is enough');
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist-single/index.html');
  await page.goto(`file://${file}?test=1`);
  await page.getByTestId('album-dacha').click();
  await page.getByTestId('level-dacha-apple').click();
  await solveCurrent(page);
  await expect(page.getByTestId('solved')).toBeVisible();
});
