import { readLocal, writeLocal, type Platform, type SaveData } from './Platform';

/**
 * Stand-in for the Yandex SDK: localStorage saves and a fake ad overlay,
 * so the game runs on localhost, GitHub Pages and from file://.
 */
export class LocalPlatform implements Platform {
  readonly name = 'local';
  readonly lang: string;
  private pauseCb: (paused: boolean) => void = () => {};

  constructor(private readonly fakeAdMs = 1200) {
    const q = new URLSearchParams(location.search).get('lang');
    this.lang = q ?? (navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en');
  }

  ready(): void {
    console.info('[platform] ready');
  }
  gameplayStart(): void {}
  gameplayStop(): void {}

  async loadData(): Promise<SaveData | null> {
    return readLocal();
  }

  async saveData(data: SaveData): Promise<void> {
    writeLocal(data);
  }

  showInterstitial(): Promise<void> {
    return this.fakeAd('Реклама (заглушка)').then(() => undefined);
  }

  showRewarded(): Promise<boolean> {
    return this.fakeAd('Видео за награду (заглушка)').then(() => true);
  }

  onPauseChange(cb: (paused: boolean) => void): void {
    this.pauseCb = cb;
  }

  private fakeAd(text: string): Promise<void> {
    this.pauseCb(true);
    const el = document.createElement('div');
    el.className = 'fake-ad';
    el.dataset.testid = 'fake-ad';
    el.textContent = text;
    document.body.append(el);
    return new Promise((resolve) =>
      setTimeout(() => {
        el.remove();
        this.pauseCb(false);
        resolve();
      }, this.fakeAdMs),
    );
  }
}
