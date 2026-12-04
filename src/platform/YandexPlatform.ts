import { normalizeSave, readLocal, writeLocal, type Platform, type SaveData } from './Platform';

/* Minimal typings for the parts of the Yandex Games SDK v2 we use. */
interface AdvCallbacks {
  onOpen?: () => void;
  onClose?: (wasShown?: boolean) => void;
  onError?: (e: unknown) => void;
  onOffline?: () => void;
  onRewarded?: () => void;
}
interface YPlayer {
  getData(): Promise<Record<string, unknown>>;
  setData(data: Record<string, unknown>, flush?: boolean): Promise<void>;
}
export interface YSDK {
  environment: { i18n: { lang: string } };
  features: {
    LoadingAPI?: { ready(): void };
    GameplayAPI?: { start(): void; stop(): void };
  };
  adv: {
    showFullscreenAdv(o: { callbacks: AdvCallbacks }): void;
    showRewardedVideo(o: { callbacks: AdvCallbacks }): void;
  };
  getPlayer(): Promise<YPlayer>;
  on?(event: 'game_api_pause' | 'game_api_resume', cb: () => void): void;
}
declare global {
  interface Window {
    YaGames?: { init(): Promise<YSDK> };
  }
}

export class YandexPlatform implements Platform {
  readonly name = 'yandex';
  readonly lang: string;
  private player: YPlayer | null = null;
  private pauseCb: (paused: boolean) => void = () => {};

  constructor(private readonly ysdk: YSDK) {
    this.lang = ysdk.environment?.i18n?.lang ?? 'ru';
    ysdk.on?.('game_api_pause', () => this.pauseCb(true));
    ysdk.on?.('game_api_resume', () => this.pauseCb(false));
  }

  ready(): void {
    this.ysdk.features.LoadingAPI?.ready();
  }
  gameplayStart(): void {
    this.ysdk.features.GameplayAPI?.start();
  }
  gameplayStop(): void {
    this.ysdk.features.GameplayAPI?.stop();
  }

  async loadData(): Promise<SaveData | null> {
    try {
      this.player = await this.ysdk.getPlayer();
      const cloud = await this.player.getData();
      if (cloud && Object.keys(cloud).length) return normalizeSave(cloud.save ?? cloud);
    } catch (e) {
      console.warn('[yandex] player data unavailable, using localStorage', e);
    }
    return readLocal();
  }

  async saveData(data: SaveData): Promise<void> {
    writeLocal(data);
    try {
      await this.player?.setData({ save: data }, false);
    } catch (e) {
      console.warn('[yandex] setData failed', e);
    }
  }

  showInterstitial(): Promise<void> {
    return new Promise((resolve) => {
      this.ysdk.adv.showFullscreenAdv({
        callbacks: {
          onOpen: () => this.pauseCb(true),
          onClose: () => {
            this.pauseCb(false);
            resolve();
          },
          onError: () => {
            this.pauseCb(false);
            resolve();
          },
          onOffline: () => resolve(),
        },
      });
    });
  }

  showRewarded(): Promise<boolean> {
    return new Promise((resolve) => {
      let rewarded = false;
      this.ysdk.adv.showRewardedVideo({
        callbacks: {
          onOpen: () => this.pauseCb(true),
          onRewarded: () => {
            rewarded = true;
          },
          onClose: () => {
            this.pauseCb(false);
            resolve(rewarded);
          },
          onError: () => {
            this.pauseCb(false);
            resolve(false);
          },
        },
      });
    });
  }

  onPauseChange(cb: (paused: boolean) => void): void {
    this.pauseCb = cb;
  }
}
