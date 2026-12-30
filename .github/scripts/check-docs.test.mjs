import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'check-docs.mjs');
let repository;

function write(file, text) {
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
    write('docs/developing/run.md', `# Run it\n\n${'word '.repeat(998)}\n\n\`\`\`sh\npnpm dev\n\`\`\`\n`);
    write(
      'README.md',
      [
        '# Home',
        '## The `pnpm dev` command!',
        '## The `pnpm dev` command!',
        '[Run](docs/developing/run.md#run-it) [folder](docs/developing) [second](#the-pnpm-dev-command-1)',
        '[site](https://example.com/missing) <a href="docs/developing/run.md">Run</a>',
        '```md\n[an example](missing.md)\n```',
      ].join('\n\n'),
    );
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
])('when %s is one word over its limit', (page, limit) => {
  let result;

  beforeEach(() => {
    write(page, 'word '.repeat(limit + 1));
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
    write('README.md', 'word '.repeat(2000));
    write('docs/old.md', 'word '.repeat(2000));
    result = check();
  });

  it('passes', () => {
    expect(result.status).toBe(0);
  });
});

describe.each([
  ['a missing file', '[gone](gone.md)', 'gone.md (no such file)'],
  ['a missing picture in HTML', '<img src="gone.webp" alt="">', 'gone.webp (no such file)'],
  ['a missing heading on the same page', '[gone](#gone)', '#gone (no such heading)'],
  ['a missing heading on another page', '[gone](other.md#gone)', 'other.md#gone (no such heading)'],
])('when a page links to %s', (_, link, named) => {
  let result;

  beforeEach(() => {
    write('docs/other.md', '# Other\n');
    write('docs/page.md', `# Page\n\n${link}\n`);
    result = check();
  });

  it('names the page with its broken link', () => {
    expect(result.stderr).toBe(`docs/page.md:3: broken link ${named}.\n`);
    expect(result.status).toBe(1);
  });
});
