# Японские картинки (nonogram-albums)

Нонограммы с тематическими альбомами для Яндекс Игр. TypeScript + Vite, сетка на Canvas 2D, меню на DOM.

Играть в браузере: https://fenix-life.github.io/nonogram-albums/

## Запуск

```bash
npm install
npm run dev            # localhost, обновляется при правках
npm run build          # проверка типов + сборка в dist/ (её грузим в Яндекс)
npm run preview        # открыть dist/ как на проде
npm run build:single   # dist-single/index.html — один файл, открывается двойным кликом
npm run zip            # проверить dist/ по правилам Яндекса и собрать release/nonogram-albums-yandex.zip
```

## Тесты

```bash
npm test               # Vitest: логика, решатель, у каждого уровня одно решение без перебора
npm run test:e2e       # Playwright: ПК 1280×720, Pixel 7, iPhone SE (сборка + браузер)
```

Первый раз для e2e: `npx playwright install chromium`.

E2E проверяют: нет прокрутки страницы, поле и кнопки на экране при повороте, уровень решается,
прогресс переживает перезагрузку, ошибка в щадящем режиме, подсказка за рекламу,
звук глохнет при скрытии вкладки, однофайловая сборка работает с file://.

## С настоящим Яндекс SDK локально

```bash
npm run build
npx @yandex-games/sdk-dev-proxy -p dist --app-id=<ID игры из консоли>
```

Без Яндекса (dev, GitHub Pages, file://) игра сама переключается на `LocalPlatform`:
сохранения в localStorage, реклама — заглушка на 1 секунду. Принудительно: `?platform=local`.
Полезные параметры: `?lang=en`, `?test=1` (быстрая реклама и `window.__nonogram` для тестов).

## CI (GitHub Actions)

На каждый push и PR: типы, Vitest, сборки, проверка архива (index.html в корне, < 100 МБ,
только латиница в именах файлов, относительные пути), Playwright. В артефактах запуска:
`yandex-zip` (грузить в консоль Яндекса) и `single-file-html`. Из `main` сборка выкладывается на GitHub Pages.

## Устройство

```
src/core/nonogram.ts   подсказки, проверка, построчный решатель (чистые функции)
src/core/levels.ts     альбомы и картинки ASCII-артом ('.' пусто, буква = цвет)
src/core/game.ts       состояние партии: закрашено/крестик, щадящий режим, подсказки
src/platform/          Platform: YandexPlatform (SDK) и LocalPlatform (заглушка), сохранения
src/audio.ts           звуки на WebAudio, mute при скрытой вкладке и рекламе
src/ui/board.ts        Canvas: отрисовка, тапы и протяжка по линии, финал с раскраской
src/ui/app.ts          экраны: альбомы → уровни → игра
```

Новый уровень: добавить картинку в `levels.ts` и запустить `npm test` — тест скажет,
если у неё несколько решений или нужно угадывать.

## Перед отправкой на модерацию

Руками: загрузить zip в черновик, открыть с `?debug-mode=16` и проверить в debug-панели,
что вызываются `LoadingAPI.ready`, `GameplayAPI.start/stop`, реклама ставит игру на паузу и глушит звук.
