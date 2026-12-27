export const APP_LETTERS_MAX_LENGTH = 2;
export const APP_NAME_MAX_LENGTH = 12;

const LEFT_OUT_WORDS = new Set(['the', 'ye', 'old', 'olde', 'a', 'and', 'of', 'at']);
const OLD_WORDS = new Set(['old', 'olde']);

function wordsOf(venueName: string) {
  return venueName
    .split(/[\s\-–—/]+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+/u, ''))
    .filter((word) => word !== '');
}

function isLeftOut(word: string) {
  return LEFT_OUT_WORDS.has(word.toLowerCase());
}

function wordsForLetters(words: string[]) {
  const kept = words.filter((word) => !isLeftOut(word));
  if (kept.length === 0) {
    return words;
  }
  if (kept.length === 1) {
    return words.filter((word) => !isLeftOut(word) || OLD_WORDS.has(word.toLowerCase()));
  }
  return kept;
}

export function appLettersFor(venueName: string): string {
  return wordsForLetters(wordsOf(venueName))
    .slice(0, APP_LETTERS_MAX_LENGTH)
    .map((word) => String.fromCodePoint(word.codePointAt(0) ?? 0).toUpperCase())
    .join('');
}

function wordsThatFit(words: string[]) {
  let count = words.length;
  while (words.slice(0, count).join(' ').length > APP_NAME_MAX_LENGTH) {
    count -= 1;
  }
  return words.slice(0, count).join(' ');
}

export function appNameFor(venueName: string): string {
  const name = venueName.trim();
  if (name.length <= APP_NAME_MAX_LENGTH) {
    return name;
  }
  const words = name.split(/\s+/);
  const kept = words.filter((word) => !isLeftOut(word) && /[\p{L}\p{N}]/u.test(word));
  const [first = name] = kept.length > 0 ? kept : words;
  if (first.length > APP_NAME_MAX_LENGTH) {
    return first.slice(0, APP_NAME_MAX_LENGTH);
  }
  return wordsThatFit(kept.length > 0 ? kept : words);
}

type VenueStaffApp = { name: string; appName: string | null; appLetters: string | null };

export function staffAppOf({ name, appName, appLetters }: VenueStaffApp) {
  return { name: appName ?? appNameFor(name), letters: appLetters ?? appLettersFor(name) };
}
