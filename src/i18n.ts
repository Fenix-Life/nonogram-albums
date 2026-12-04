const dict = {
  ru: {
    title: 'Японские картинки',
    albums: 'Альбомы',
    fill: 'Закрасить',
    cross: 'Крестик',
    hint: 'Подсказка',
    mistakes: 'Ошибки',
    next: 'Дальше',
    toAlbum: 'К альбому',
    solved: 'Готово!',
    soundOn: 'Звук включён',
    soundOff: 'Звук выключен',
    back: 'Назад',
    locked: 'Сначала реши предыдущую',
    albumDone: 'Альбом собран!',
  },
  en: {
    title: 'Picture Puzzles',
    albums: 'Albums',
    fill: 'Fill',
    cross: 'Cross',
    hint: 'Hint',
    mistakes: 'Mistakes',
    next: 'Next',
    toAlbum: 'To album',
    solved: 'Solved!',
    soundOn: 'Sound on',
    soundOff: 'Sound off',
    back: 'Back',
    locked: 'Solve the previous one first',
    albumDone: 'Album complete!',
  },
} as const;

export type Lang = keyof typeof dict;
export type Key = keyof (typeof dict)['ru'];

let lang: Lang = 'ru';

export function setLang(l: string): void {
  // Yandex: ru for ru/be/kk/uk/uz, en otherwise.
  lang = ['ru', 'be', 'kk', 'uk', 'uz'].includes(l) ? 'ru' : 'en';
  document.documentElement.lang = lang;
}

export function getLang(): Lang {
  return lang;
}

export function t(key: Key): string {
  return dict[lang][key];
}
