const accented: Record<string, string> = {
  a: 'á',
  b: 'ƀ',
  c: 'ç',
  d: 'ð',
  e: 'é',
  f: 'ƒ',
  g: 'ĝ',
  h: 'ĥ',
  i: 'í',
  j: 'ĵ',
  k: 'ķ',
  l: 'ļ',
  m: 'ɱ',
  n: 'ñ',
  o: 'ö',
  p: 'ρ',
  q: 'ǫ',
  r: 'ŕ',
  s: 'š',
  t: 'ţ',
  u: 'ú',
  v: 'ṽ',
  w: 'ŵ',
  x: 'ẋ',
  y: 'ý',
  z: 'ž',
  A: 'À',
  B: 'Ɓ',
  C: 'Ç',
  D: 'Ð',
  E: 'É',
  F: 'Ƒ',
  G: 'Ĝ',
  H: 'Ĥ',
  I: 'Í',
  J: 'Ĵ',
  K: 'Ķ',
  L: 'Ļ',
  M: 'Ṁ',
  N: 'Ñ',
  O: 'Ö',
  P: 'Þ',
  Q: 'Ǫ',
  R: 'Ŕ',
  S: 'Š',
  T: 'Ţ',
  U: 'Ú',
  V: 'Ṽ',
  W: 'Ŵ',
  X: 'Ẋ',
  Y: 'Ý',
  Z: 'Ž',
};

const placeholdersAndMarkup = /(\{\{[^}]*\}\}|<[^>]*>|\$t\([^)]*\))/;

const TYPICAL_GROWTH_OVER_ENGLISH = 0.3;

function accent(text: string): string {
  return text.replaceAll(/[a-zA-Z]/g, (c) => accented[c] ?? c);
}

function padToTypicalTranslationLength(visibleText: string): string {
  return '~'.repeat(Math.ceil(visibleText.length * TYPICAL_GROWTH_OVER_ENGLISH));
}

function pseudoString(text: string): string {
  const parts = text.split(placeholdersAndMarkup);
  const isPlaceholderOrMarkup = (index: number) => index % 2 === 1;
  const visibleText = parts.filter((_part, index) => !isPlaceholderOrMarkup(index)).join('');
  const body = parts.map((part, index) => (isPlaceholderOrMarkup(index) ? part : accent(part))).join('');
  return `[${body} ${padToTypicalTranslationLength(visibleText)}]`;
}

type Resource = { [key: string]: string | Resource };

export function pseudoLocalise(resource: Resource): Resource {
  const localised: Resource = {};
  for (const [key, value] of Object.entries(resource)) {
    localised[key] = typeof value === 'string' ? pseudoString(value) : pseudoLocalise(value);
  }
  return localised;
}
