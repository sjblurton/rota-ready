import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';

const themeCss = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const tokenSets = [':root'];
const brandTokenSets = [':root', '.dark'];
const semanticColours = [
  'today',
  'past',
  'closed',
  'unavailable',
  'unavailable-part',
  'warning',
  'success',
  'shift',
  'info',
];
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

type ThemeBlock = { css: string; selector: string };

function tokensOf({ css, selector }: ThemeBlock) {
  const block = new RegExp(String.raw`(?:^|\n)${escapeForRegExp(selector)}\s*\{([^}]*)\}`).exec(css)?.[1];
  if (block === undefined) {
    throw new Error(`index.css has no ${selector} block`);
  }
  return new Map(
    [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name = '', value = '']) => [name, value.trim()]),
  );
}

function relativeLuminance(oklch: string) {
  const match = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)\s*\)$/.exec(oklch);
  if (!match) {
    throw new Error(`${oklch} is not an opaque oklch() colour`);
  }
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

type ColourPair = { one: string; two: string };

function contrastRatio({ one, two }: ColourPair) {
  const [lighter = 0, darker = 0] = [relativeLuminance(one), relativeLuminance(two)].toSorted((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

type ForegroundOnBackground = { foreground: string; background: string };

function checkerFor({ css, selector }: ThemeBlock) {
  const tokens = tokensOf({ css, selector });
  const value = (name: string) => {
    const found = tokens.get(name);
    if (!found) {
      throw new Error(`${selector} has no --${name}`);
    }
    return found;
  };
  return ({ foreground, background }: ForegroundOnBackground, kind: ContrastKind): ContrastCheck => ({
    pair: `${foreground} on ${background}`,
    kind,
    ratio: contrastRatio({ one: value(foreground), two: value(background) }),
  });
}

function contrastChecks({ css, selector }: ThemeBlock): ContrastCheck[] {
  const check = checkerFor({ css, selector });
  return semanticColours.flatMap((colour) => [
    check({ foreground: `${colour}-foreground`, background: colour }, 'text'),
    check({ foreground: `${colour}-border`, background: colour }, 'nonText'),
    check({ foreground: `${colour}-border`, background: 'background' }, 'nonText'),
  ]);
}

function brandChecks({ css, selector }: ThemeBlock): ContrastCheck[] {
  const check = checkerFor({ css, selector });
  return [
    check({ foreground: 'primary-foreground', background: 'primary' }, 'text'),
    check({ foreground: 'sidebar-primary-foreground', background: 'sidebar-primary' }, 'text'),
    check({ foreground: 'ring', background: 'background' }, 'nonText'),
    check({ foreground: 'ring', background: 'card' }, 'nonText'),
  ];
}

function plusChecks({ css, selector }: ThemeBlock): ContrastCheck[] {
  const check = checkerFor({ css, selector });
  return [
    check({ foreground: 'add-mark', background: 'muted' }, 'nonText'),
    check({ foreground: 'add-mark', background: 'background' }, 'nonText'),
    check({ foreground: 'add-mark', background: 'closed' }, 'nonText'),
    check({ foreground: 'muted-foreground', background: 'muted' }, 'nonText'),
    check({ foreground: 'muted-foreground', background: 'unavailable' }, 'nonText'),
  ];
}

function coverChecks({ css, selector }: ThemeBlock): ContrastCheck[] {
  const check = checkerFor({ css, selector });
  return [
    check({ foreground: 'needs-cover-foreground', background: 'needs-cover' }, 'text'),
    check({ foreground: 'needs-cover', background: 'background' }, 'text'),
  ];
}

function warningOutlineChecks({ css, selector }: ThemeBlock): ContrastCheck[] {
  const check = checkerFor({ css, selector });
  return [
    check({ foreground: 'warning-border', background: 'shift' }, 'nonText'),
    check({ foreground: 'warning-border', background: 'closed' }, 'nonText'),
    check({ foreground: 'warning-border', background: 'needs-cover-foreground' }, 'nonText'),
    check({ foreground: 'needs-cover-foreground', background: 'needs-cover' }, 'nonText'),
  ];
}

function controlBorderChecks({ css, selector }: ThemeBlock): ContrastCheck[] {
  const check = checkerFor({ css, selector });
  return ['background', 'card', 'popover', 'muted', ...semanticColours].map((background) =>
    check({ foreground: 'control-border', background }, 'nonText'),
  );
}

function mutedTokenOnSplit(css: string) {
  const utility = /@utility day-unavailable-split\s*\{([^}]*)\}/.exec(css)?.[1];
  if (utility === undefined) {
    throw new Error('index.css has no day-unavailable-split utility');
  }
  return /--muted-foreground:\s*var\(--([\w-]+)\)/.exec(utility)?.[1] ?? 'muted-foreground';
}

function splitDayChecks({ css, selector }: ThemeBlock): ContrastCheck[] {
  const check = checkerFor({ css, selector });
  const texts = new Set([
    'unavailable-foreground',
    'foreground',
    'past-foreground',
    'closed-foreground',
    mutedTokenOnSplit(css),
  ]);
  const halves = ['unavailable', 'background', 'past', 'closed'];
  return [...texts].flatMap((foreground) => halves.map((background) => check({ foreground, background }, 'text')));
}

function failing(checks: ContrastCheck[], kind: ContrastKind) {
  return checks
    .filter((check) => check.kind === kind && check.ratio < minimumRatio[kind])
    .map((check) => `${check.pair}: ${check.ratio.toFixed(2)}:1`);
}

describe.each(tokenSets)('when the %s colours are checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = contrastChecks({ css: themeCss, selector });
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
    checks = contrastChecks({ css: lightened, selector: ':root' });
  });

  it('names the pair that fails', () => {
    expect(failing(checks, 'text')).toEqual([expect.stringMatching(/^warning-foreground on warning: /)]);
  });
});

describe('when a border is lightened below 3:1', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(/--today-border:[^;]+;/, '--today-border: oklch(0.882 0.059 254.128);');
    checks = contrastChecks({ css: lightened, selector: ':root' });
  });

  it('names the pairs that fail', () => {
    expect(failing(checks, 'nonText')).toEqual([
      expect.stringMatching(/^today-border on today: /),
      expect.stringMatching(/^today-border on background: /),
    ]);
  });
});

describe.each(tokenSets)('when the %s plus on an empty box of the phone Rota is checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = plusChecks({ css: themeCss, selector });
  });

  it('gives it at least 3:1 on every box it sits on', () => {
    expect(failing(checks, 'nonText')).toEqual([]);
  });
});

describe('when the plus is lightened below 3:1', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(/--add-mark:[^;]+;/, '--add-mark: oklch(0.63 0 0);');
    checks = plusChecks({ css: lightened, selector: ':root' });
  });

  it('names the box it can no longer be seen on', () => {
    expect(failing(checks, 'nonText')).toEqual([expect.stringMatching(/^add-mark on closed: /)]);
  });
});

describe.each(tokenSets)('when the %s border of an unticked box or radio button is checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = controlBorderChecks({ css: themeCss, selector });
  });

  it('gives it at least 3:1 on the page, a card, a popover and every tint', () => {
    expect(failing(checks, 'nonText')).toEqual([]);
  });
});

describe('when the box border is lightened below 3:1', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(/--control-border:[^;]+;/, '--control-border: oklch(0.65 0 0);');
    checks = controlBorderChecks({ css: lightened, selector: ':root' });
  });

  it('names the tint it can no longer be seen on', () => {
    expect(failing(checks, 'nonText')).toContainEqual(expect.stringMatching(/^control-border on closed: /));
  });
});

describe.each(tokenSets)('when the %s Needs cover colour is checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = coverChecks({ css: themeCss, selector });
  });

  it('gives it at least 4.5:1 behind the times and as text on the page', () => {
    expect(failing(checks, 'text')).toEqual([]);
  });
});

describe.each(tokenSets)('when the %s warning outline on a phone Shift box is checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = warningOutlineChecks({ css: themeCss, selector });
  });

  it('gives it at least 3:1 on every fill, or on the gap inside it on Needs cover', () => {
    expect(failing(checks, 'nonText')).toEqual([]);
  });
});

describe.each(tokenSets)('when the %s text on a half-red day of the computer Rota is checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = splitDayChecks({ css: themeCss, selector });
  });

  it('gives it at least 4.5:1 on the red half and on what shows through the other', () => {
    expect(failing(checks, 'text')).toEqual([]);
  });
});

describe.each(brandTokenSets)('when the %s brand colours are checked', (selector) => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    checks = brandChecks({ css: themeCss, selector });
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
    checks = brandChecks({ css: lightened, selector: ':root' });
  });

  it('names the primary text pair', () => {
    expect(failing(checks, 'text')).toEqual([expect.stringMatching(/^primary-foreground on primary: /)]);
  });
});

describe('when the focus ring is lightened below 3:1', () => {
  let checks: ContrastCheck[];

  beforeEach(() => {
    const lightened = themeCss.replace(/--ring:[^;]+;/, '--ring: oklch(0.85 0.05 170);');
    checks = brandChecks({ css: lightened, selector: ':root' });
  });

  it('names the ring pairs', () => {
    expect(failing(checks, 'nonText')).toEqual([
      expect.stringMatching(/^ring on background: /),
      expect.stringMatching(/^ring on card: /),
    ]);
  });
});
