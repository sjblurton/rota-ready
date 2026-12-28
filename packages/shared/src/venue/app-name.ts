export const APP_LETTERS_MAX_LENGTH = 2;
export const APP_NAME_MAX_LENGTH = 12;

const LEFT_OUT_WORDS = new Set(['the', 'ye', 'old', 'olde', 'a', 'and', 'of', 'at']);
const OLD_WORDS = new Set(['old', 'olde']);
const OPENING_WORDS = new Set(['the', 'ye', ...OLD_WORDS]);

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

function wordsThatFit(words: string[]) {
  let count = words.length;
  while (words.slice(0, count).join(' ').length > APP_NAME_MAX_LENGTH) {
    count -= 1;
  }
  return words.slice(0, count).join(' ');
}

function withoutPunctuation(word: string) {
  return word.replaceAll(/[^\p{L}\p{N}]/gu, '');
}

function isNamingWord(word: string) {
  const bare = withoutPunctuation(word);
  return bare !== '' && !isLeftOut(bare);
}

function withoutOpeningWords(words: string[]) {
  const namingWordCount = words.filter(isNamingWord).length;
  if (namingWordCount === 0) {
    return words;
  }
  const start = words.findIndex((word) => {
    const bare = withoutPunctuation(word).toLowerCase();
    return !OPENING_WORDS.has(bare) || (namingWordCount === 1 && OLD_WORDS.has(bare));
  });
  return words.slice(start);
}

export function appNameFor(venueName: string): string {
  const words = withoutOpeningWords(venueName.trim().split(/\s+/));
  const name = words.join(' ');
  if (name.length <= APP_NAME_MAX_LENGTH) {
    return name;
  }
  const namingWords = words.filter(isNamingWord);
  const candidates = namingWords.length > 0 ? namingWords : words;
  const [first = name] = candidates;
  if (first.length > APP_NAME_MAX_LENGTH) {
    return first.slice(0, APP_NAME_MAX_LENGTH);
  }
  return wordsThatFit(candidates);
}

export function appLettersFor(venueName: string): string {
  return wordsForLetters(wordsOf(appNameFor(venueName)))
    .slice(0, APP_LETTERS_MAX_LENGTH)
    .map((word) => String.fromCodePoint(word.codePointAt(0) ?? 0).toUpperCase())
    .join('');
}

type VenueStaffApp = { name: string; appName: string | null; appLetters: string | null };

export function staffAppOf({ name, appName, appLetters }: VenueStaffApp) {
  return { name: appName ?? appNameFor(name), letters: appLetters ?? appLettersFor(name) };
}
