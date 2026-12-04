import './style.css';
import { setLang } from './i18n';
import { createPlatform } from './platform';
import { App } from './ui/app';

async function boot(): Promise<void> {
  const platform = await createPlatform();
  setLang(platform.lang);
  const root = document.getElementById('app');
  if (!root) throw new Error('#app not found');
  const app = new App(root, platform);
  if (import.meta.env.DEV || new URLSearchParams(location.search).has('test')) {
    (window as unknown as { __nonogram: unknown }).__nonogram = app.debugApi();
  }
  await app.start();
  document.body.classList.add('loaded');
}

// Block browser gestures that fight with the game on mobile.
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

void boot();
