import { parsePicture, type Puzzle } from './nonogram';

/**
 * Original pixel pictures. '.' = empty, letters = palette colours.
 * Every level must be solvable by line logic alone (checked in tests/levels.test.ts).
 */
const P: Record<string, string> = {
  R: '#d9483b', // red
  G: '#4f9a45', // green
  D: '#2f6b2a', // dark green
  Y: '#f2c230', // yellow
  O: '#ee8a2b', // orange
  B: '#8a5a33', // brown
  K: '#2b2b2b', // black
  W: '#f4f1e8', // white
  S: '#5aa7d8', // sky blue
  N: '#1f4f7a', // navy
  P: '#e98aa0', // pink
  A: '#9aa3ad', // grey
};

export interface Level {
  puzzle: Puzzle;
  title: { ru: string; en: string };
}

export interface Album {
  id: string;
  title: { ru: string; en: string };
  levels: Level[];
}

function lvl(id: string, ru: string, en: string, rows: string[]): Level {
  return { puzzle: parsePicture(id, rows, P), title: { ru, en } };
}

export const ALBUMS: Album[] = [
  {
    id: 'dacha',
    title: { ru: 'Дача', en: 'Summer house' },
    levels: [
      lvl('dacha-apple', 'Яблоко', 'Apple', [
        '..G..',
        '.RRR.',
        'RRRRR',
        'RRRRR',
        '.RRR.',
      ]),
      lvl('dacha-house', 'Домик', 'House', [
        '..R..',
        '.RRR.',
        'RRRRR',
        '.YBY.',
        '.YBY.',
      ]),
      lvl('dacha-sunflower', 'Подсолнух', 'Sunflower', [
        '...YYYY...',
        '..YBBBBY..',
        '.YBBBBBBY.',
        '.YBBBBBBY.',
        '..YBBBBY..',
        '...YYYY...',
        '.....G....',
        '..GG.G....',
        '...GGG.GG.',
        '.....GGG..',
      ]),
    ],
  },
  {
    id: 'animals',
    title: { ru: 'Животные', en: 'Animals' },
    levels: [
      lvl('animals-fish', 'Рыбка', 'Fish', [
        '..S..',
        '.SSSS',
        'SKSS.',
        '.SSSS',
        '..S..',
      ]),
      lvl('animals-duckling', 'Утёнок', 'Duckling', [
        '..YYY...',
        '.YYKY...',
        '.YYYYOO.',
        '..YYY...',
        '.YYYYYYY',
        'YYYYYYYY',
        '.YYYYYY.',
        '..YYYY..',
      ]),
      lvl('animals-cat', 'Кот', 'Cat', [
        'O........O',
        'OO......OO',
        'OOOOOOOOOO',
        'OOKOOOOKOO',
        'OOOOOOOOOO',
        '..OOPPOO..',
        '...OOOO...',
        '..OOOOOO..',
        '.OOOOOOOOO',
        '.OOOOOOOO.',
      ]),
    ],
  },
  {
    id: 'travel',
    title: { ru: 'Путешествия', en: 'Travel' },
    levels: [
      lvl('travel-boat', 'Лодка', 'Boat', [
        '..R..',
        '..WW.',
        '.WWW.',
        'BBBBB',
        '.BBB.',
      ]),
      lvl('travel-fir', 'Ёлка', 'Fir tree', [
        '...GG...',
        '..GGGG..',
        '...GG...',
        '.GGGGGG.',
        '..GGGG..',
        'GGGGGGGG',
        '...BB...',
        '...BB...',
      ]),
      lvl('travel-suitcase', 'Чемодан', 'Suitcase', [
        '...KK...',
        '..K..K..',
        'BBBBBBBB',
        'BYBBBBYB',
        'BYBBBBYB',
        'BYB..BYB',
        'BYBBBBYB',
        'BBBBBBBB',
      ]),
    ],
  },
];

export function findLevel(id: string): { album: Album; index: number; level: Level } | undefined {
  for (const album of ALBUMS) {
    const index = album.levels.findIndex((l) => l.puzzle.id === id);
    if (index >= 0) return { album, index, level: album.levels[index] };
  }
  return undefined;
}
