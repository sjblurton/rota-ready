import { directions } from './src/prototype-brand/prototype-brand-palettes.ts';

const base = {
  light: {
    '--background': 'oklch(1 0 0)', '--foreground': 'oklch(0.145 0 0)', '--card': 'oklch(1 0 0)', '--card-foreground': 'oklch(0.145 0 0)',
    '--popover': 'oklch(1 0 0)', '--popover-foreground': 'oklch(0.145 0 0)', '--primary': 'oklch(0.4 0.085 172)', '--primary-foreground': 'oklch(0.985 0 0)',
    '--secondary': 'oklch(0.97 0 0)', '--secondary-foreground': 'oklch(0.205 0 0)', '--muted': 'oklch(0.97 0 0)', '--muted-foreground': 'oklch(0.556 0 0)',
    '--accent': 'oklch(0.97 0 0)', '--accent-foreground': 'oklch(0.205 0 0)', '--ring': 'oklch(0.58 0.13 170)',
    '--sidebar': 'oklch(0.985 0 0)', '--sidebar-foreground': 'oklch(0.145 0 0)', '--sidebar-primary': 'oklch(0.4 0.085 172)', '--sidebar-primary-foreground': 'oklch(0.985 0 0)',
    '--sidebar-accent': 'oklch(0.97 0 0)', '--sidebar-accent-foreground': 'oklch(0.205 0 0)',
  },
  dark: {
    '--background': 'oklch(0.145 0 0)', '--foreground': 'oklch(0.985 0 0)', '--card': 'oklch(0.205 0 0)', '--card-foreground': 'oklch(0.985 0 0)',
    '--popover': 'oklch(0.205 0 0)', '--popover-foreground': 'oklch(0.985 0 0)', '--primary': 'oklch(0.78 0.12 172)', '--primary-foreground': 'oklch(0.205 0 0)',
    '--secondary': 'oklch(0.269 0 0)', '--secondary-foreground': 'oklch(0.985 0 0)', '--muted': 'oklch(0.269 0 0)', '--muted-foreground': 'oklch(0.708 0 0)',
    '--accent': 'oklch(0.269 0 0)', '--accent-foreground': 'oklch(0.985 0 0)', '--ring': 'oklch(0.65 0.12 170)',
    '--sidebar': 'oklch(0.205 0 0)', '--sidebar-foreground': 'oklch(0.985 0 0)', '--sidebar-primary': 'oklch(0.78 0.12 172)', '--sidebar-primary-foreground': 'oklch(0.205 0 0)',
    '--sidebar-accent': 'oklch(0.269 0 0)', '--sidebar-accent-foreground': 'oklch(0.985 0 0)',
  },
};

function parse(value) {
  const m = value.match(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)/);
  return { L: +m[1], C: +m[2], h: +m[3] };
}
function toLinear({ L, C, h }) {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.min(1, Math.max(0, v)));
}
const lum = (v) => { const [r, g, b] = toLinear(parse(v)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const textPairs = [
  ['--foreground', '--background'], ['--card-foreground', '--card'], ['--popover-foreground', '--popover'],
  ['--primary-foreground', '--primary'], ['--secondary-foreground', '--secondary'], ['--muted-foreground', '--muted'],
  ['--muted-foreground', '--background'], ['--muted-foreground', '--card'], ['--accent-foreground', '--accent'],
  ['--primary', '--background'], ['--primary', '--card'],
  ['--sidebar-foreground', '--sidebar'], ['--sidebar-primary-foreground', '--sidebar-primary'], ['--sidebar-accent-foreground', '--sidebar-accent'],
];
const uiPairs = [['--ring', '--background'], ['--ring', '--card']];

let fails = 0;
const rows = [];
for (const d of [{ slug: 'today', name: 'Today (baseline)', light: {}, dark: {} }, ...directions]) {
  for (const mode of ['light', 'dark']) {
    const t = mode === 'dark' ? { ...base.dark, ...d.light, ...d.dark } : { ...base.light, ...d.light };
    const results = [];
    for (const [fg, bg] of textPairs) results.push({ fg, bg, r: ratio(t[fg], t[bg]), min: 4.5 });
    for (const [fg, bg] of uiPairs) results.push({ fg, bg, r: ratio(t[fg], t[bg]), min: 3 });
    const bad = results.filter((x) => x.r < x.min);
    const lowest = results.reduce((a, b) => (a.r / a.min < b.r / b.min ? a : b));
    const isBaseline = d.slug === 'today';
    if (!isBaseline) fails += bad.length;
    rows.push(`${d.name.padEnd(18)} ${mode.padEnd(5)} pairs=${results.length} fail=${bad.length} lowest=${lowest.r.toFixed(2)} (${lowest.fg} on ${lowest.bg}, needs ${lowest.min})` + (bad.length ? '\n    FAIL: ' + bad.map((x) => `${x.fg}/${x.bg} ${x.r.toFixed(2)}`).join(', ') : ''));
  }
}
console.log(rows.join('\n'));
if (process.argv.includes('--detail')) {
  for (const d of directions) for (const mode of ['light', 'dark']) {
    const t = mode === 'dark' ? { ...base.dark, ...d.light, ...d.dark } : { ...base.light, ...d.light };
    console.log(`\n${d.name} ${mode}`);
    for (const [fg, bg] of [...textPairs, ...uiPairs]) console.log(`  ${fg} on ${bg}: ${ratio(t[fg], t[bg]).toFixed(2)}`);
  }
}
process.exit(fails ? 1 : 0);
