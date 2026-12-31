import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'check-docs.mjs');
let repository;

function write({ file, text }) {
  mkdirSync(path.join(repository, path.dirname(file)), { recursive: true });
  writeFileSync(path.join(repository, file), text);
}

function check() {
  return spawnSync('node', [script], { cwd: repository, encoding: 'utf8' });
}

beforeEach(() => {
  repository = mkdtempSync(path.join(tmpdir(), 'check-docs-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repository });
});

afterEach(() => {
  rmSync(repository, { recursive: true, force: true });
});

describe('when every page is within its limit and every link leads somewhere', () => {
  let result;

  beforeEach(() => {
    write({
      file: 'docs/developing/run.md',
      text: `# Run it\n\n${'word '.repeat(998)}\n\n\`\`\`sh\npnpm dev\n\`\`\`\n`,
    });
    write({
      file: 'README.md',
      text: [
        '# Home',
        '## The `pnpm dev` command!',
        '## The `pnpm dev` command!',
        '[Run](docs/developing/run.md#run-it) [folder](docs/developing) [second](#the-pnpm-dev-command-1)',
        '[site](https://example.com/missing) <a href="docs/developing/run.md">Run</a>',
        '```md\n[an example](missing.md)\n```',
      ].join('\n\n'),
    });
    result = check();
  });

  it('says how many pages it checked', () => {
    expect(result.stdout).toBe('Checked 2 pages: no broken links, none over its word limit.\n');
    expect(result.status).toBe(0);
  });
});

describe.each([
  ['docs/developing/long.md', 1000],
  ['docs/how-its-built/long.md', 900],
  ['README.md', 500],
])('when %s is one word over its limit', (page, limit) => {
  let result;

  beforeEach(() => {
    write({ file: page, text: 'word '.repeat(limit + 1) });
    result = check();
  });

  it('names the page with its count over the limit', () => {
    expect(result.stderr).toBe(`${page}: ${limit + 1} words, and the limit is ${limit}.\n`);
    expect(result.status).toBe(1);
  });
});

describe('when a long page is outside the folders with a limit', () => {
  let result;

  beforeEach(() => {
    write({ file: 'apps/web/README.md', text: 'word '.repeat(2000) });
    write({ file: 'docs/old.md', text: 'word '.repeat(2000) });
    result = check();
  });

  it('passes', () => {
    expect(result.status).toBe(0);
  });
});

describe('when a page with front matter is exactly at its limit', () => {
  let result;

  beforeEach(() => {
    write({ file: 'docs/developing/full.md', text: `---\nname: full\n---\n\n${'word '.repeat(1000)}\n` });
    result = check();
  });

  it('passes', () => {
    expect(result.status).toBe(0);
  });
});

describe.each([
  ['a file from the root of the repo', '[other](/docs/other.md)'],
  ['an anchor written in HTML', '[here](other.md#here)'],
  ['an email address', '[mail](mailto:someone@example.com)'],
  ['a heading with a tag in it', '[water](other.md#h2o)'],
  ['the top of a page', '[up](#top)'],
  ['nothing but a footnote', 'Text.[^1]\n\n[^1]: Note'],
  ['a missing file inside an HTML comment', '<!--\n<a href="gone.md">gone</a>\n-->'],
])('when a page links to %s', (_, link) => {
  let result;

  beforeEach(() => {
    write({ file: 'docs/other.md', text: '# Other\n\n## H<sub>2</sub>O\n\n<a id="here"></a>\n' });
    write({ file: 'docs/page.md', text: `# Page\n\n${link}\n` });
    result = check();
  });

  it('passes', () => {
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });
});

describe.each([
  ['a missing file', '[gone](gone.md)', '3: broken link gone.md (no such file)'],
  ['a missing Markdown picture', '![gone](gone.webp)', '3: broken link gone.webp (no such file)'],
  ['a missing picture in HTML', '<img src="gone.webp" alt="">', '3: broken link gone.webp (no such file)'],
  ['a missing reference-style link', '[gone][g]\n\n[g]: gone.md', '5: broken link gone.md (no such file)'],
  ['a file with a stray % in its name', '[gone](100%.md)', '3: broken link 100%.md (no such file)'],
  ['a heading with a stray %', '[gone](#100%)', '3: broken link #100% (no such heading)'],
  [
    'an anchor inside an HTML comment',
    '<!-- <a id="gone"></a> -->\n\n[gone](#gone)',
    '5: broken link #gone (no such heading)',
  ],
  ['a missing heading on the same page', '[gone](#gone)', '3: broken link #gone (no such heading)'],
  ['a missing heading on another page', '[gone](other.md#gone)', '3: broken link other.md#gone (no such heading)'],
])('when a page links to %s', (_, link, named) => {
  let result;

  beforeEach(() => {
    write({ file: 'docs/other.md', text: '# Other\n' });
    write({ file: 'docs/page.md', text: `# Page\n\n${link}\n` });
    result = check();
  });

  it('names the page with its broken link', () => {
    expect(result.stderr).toBe(`docs/page.md:${named}.\n`);
    expect(result.status).toBe(1);
  });
});
