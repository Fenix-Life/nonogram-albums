import { LocalPlatform } from './LocalPlatform';
import type { Platform } from './Platform';
import { YandexPlatform } from './YandexPlatform';

function loadScript(src: string, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    const timer = setTimeout(() => resolve(false), timeoutMs);
    s.src = src;
    s.async = true;
    s.onload = () => {
      clearTimeout(timer);
      resolve(true);
    };
    s.onerror = () => {
      clearTimeout(timer);
      resolve(false);
    };
    document.head.append(s);
  });
}

/**
 * Yandex serves its SDK at /sdk.js next to the game (also via @yandex-games/sdk-dev-proxy).
 * Anywhere else (vite dev, GitHub Pages, file://) the script is missing and we fall back
 * to LocalPlatform. Force with ?platform=local.
 */
export async function createPlatform(): Promise<Platform> {
  const params = new URLSearchParams(location.search);
  const fakeAdMs = params.has('test') ? 50 : 1200;
  if (params.get('platform') === 'local' || location.protocol === 'file:') return new LocalPlatform(fakeAdMs);

  if (await loadScript('/sdk.js', 4000)) {
    try {
      if (window.YaGames) return new YandexPlatform(await window.YaGames.init());
    } catch (e) {
      console.warn('[platform] YaGames.init failed, running locally', e);
    }
  }
  return new LocalPlatform(fakeAdMs);
}

export type { Platform, SaveData } from './Platform';
