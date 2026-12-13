import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';

const themeCss = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const tokenSets = [':root'];
const brandTokenSets = [':root', '.dark'];
const semanticColours = ['today', 'past', 'closed', 'unavailable', 'unavailable-part', 'warning', 'success', 'info'];
const minimumRatio = { text: 4.5, nonText: 3 } as const;
type ContrastKind = keyof typeof minimumRatio;

interface ContrastCheck {
  pair: string;
  kind: ContrastKind;
  ratio: number;
}

function escapeForRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokensOf(css: string, selector: string) {
  const block = new RegExp(`(?:^|\\n)${escapeForRegExp(selector)}\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  if (block === undefined) throw new Error(`index.css has no ${selector} block`);
  return new Map(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => [name, value.trim()]),
  );
}

function relativeLuminance(oklch: string) {
  const match = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(oklch);
  if (!match) throw new Error(`${oklch} is not an opaque oklch() colour`);
  const [, lightness = '', percent, chroma = '', hue = ''] = match;
  const l = Number(lightness) / (percent ? 100 : 1);
  const a = Number(chroma) * Math.cos((Number(hue) * Math.PI) / 180);
  const b = Number(chroma) * Math.sin((Number(hue) * Math.PI) / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (channel: number) => Math.min(1, Math.max(0, channel));
  const red = clamp(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short);
  const green = clamp(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short);
  const blue = clamp(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(one: string, two: string) {
  const [lighter = 0, darker = 0] = [relativeLuminance(one), relativeLuminance(two)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

function contrastChecks(css: string, selector: string): ContrastCheck[] {
  const tokens = tokensOf(css, selector);
  const value = (name: string) => {
    const found = tokens.get(name);
    if (!found) throw new Error(`${selector} has no --${name}`);
    return found;
  };
  const check = (foreground: string, background: string, kind: ContrastKind) => ({
    pair: `${foreground} on ${background}`,
    kind,
    ratio: contrastRatio(value(foreground), value(background)),
  });
  return semanticColours.flatMap((colour) => [
    check(`${colour}-foreground`, colour, 'text'),
    check(`${colour}-border`, colour, 'nonText'),
    check(`${colour}-border`, 'background', 'nonText'),
  ]);
}

function brandChecks(css: string, selector: string): ContrastCheck[] {
  const tokens = tokensOf(css, selector);
  const value = (name: string) => {
    const found = tokens.get(name);
    if (!found) throw new Error(`${selector} has no --${name}`);
    return found;
  };
  const check = (foreground: string, background: string, kind: ContrastKind) => ({
    pair: `${foreground} on ${background}`,
    kind,
    ratio: contrastRatio(value(foreground), value(background)),
  });
  return [
    check('primary-foreground', 'primary', 'text'),
    check('ring', 'background', 'nonText'),
    check('ring', 'card', 'nonText'),
  ];
}

function failing(checks: ContrastCheck[], kind: ContrastKind) {
  return checks
    .filter((check) => check.kind === kind && check.ratio < minimumRatio[kind])
    .map((check) => `${check.pair}: ${check.ratio.toFixed(2)}:1`);
}

describe.each(tokenSets)('when the %s colours are checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = contrastChecks(themeCss, selector);
  });

  it('gives every text colour at least 4.5:1 on its background', () => {
    expect(failing(checks, 'text')).toEqual([]);
  });

  it('gives every border at least 3:1 on its background and on the page', () => {
    expect(failing(checks, 'nonText')).toEqual([]);
  });
});

describe('when a text colour is lightened below AA', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(
      /--warning-foreground:[^;]+;/,
      '--warning-foreground: oklch(0.666 0.179 58.318);',
    );
    checks = contrastChecks(lightened, ':root');
  });

  it('names the pair that fails', () => {
    expect(failing(checks, 'text')).toEqual([expect.stringMatching(/^warning-foreground on warning: /)]);
  });
});

describe('when a border is lightened below 3:1', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(/--today-border:[^;]+;/, '--today-border: oklch(0.882 0.059 254.128);');
    checks = contrastChecks(lightened, ':root');
  });

  it('names the pairs that fail', () => {
    expect(failing(checks, 'nonText')).toEqual([
      expect.stringMatching(/^today-border on today: /),
      expect.stringMatching(/^today-border on background: /),
    ]);
  });
});

describe.each(brandTokenSets)('when the %s brand colours are checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = brandChecks(themeCss, selector);
  });

  it('gives the text on a primary button at least 4.5:1', () => {
    expect(failing(checks, 'text')).toEqual([]);
  });

  it('gives the focus ring at least 3:1 on the page and on a card', () => {
    expect(failing(checks, 'nonText')).toEqual([]);
  });
});

describe('when the primary is lightened below AA', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(/--primary:[^;]+;/, '--primary: oklch(0.7 0.085 172);');
    checks = brandChecks(lightened, ':root');
  });

  it('names the primary text pair', () => {
    expect(failing(checks, 'text')).toEqual([expect.stringMatching(/^primary-foreground on primary: /)]);
  });
});

describe('when the focus ring is lightened below 3:1', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(/--ring:[^;]+;/, '--ring: oklch(0.85 0.05 170);');
    checks = brandChecks(lightened, ':root');
  });

  it('names the ring pairs', () => {
    expect(failing(checks, 'nonText')).toEqual([
      expect.stringMatching(/^ring on background: /),
      expect.stringMatching(/^ring on card: /),
    ]);
  });
});
