import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'check-pr-description.mjs');
const atTheLimit = 'word '.repeat(400);
const overTheLimit = `${atTheLimit}word`;

function check({ body, login = 'sjblurton', createdAt = '2027-02-01T00:00:00Z' }) {
  return spawnSync('node', [script], {
    input: JSON.stringify({ body, user: { login }, created_at: createdAt }),
    encoding: 'utf8',
  });
}

describe('when the description is over the word limit', () => {
  let result;

  beforeEach(() => {
    result = check({ body: overTheLimit });
  });

  it('fails', () => {
    expect(result.status).toBe(1);
  });

  it('says the count, the limit and what to move out', () => {
    expect(result.stderr).toContain('has 401 words, and the limit is 400.');
    expect(result.stderr).toContain('Move test results');
  });
});

describe.each([
  ['is at the limit', { body: atTheLimit }],
  ['is empty', { body: null }],
  ['is from Dependabot', { body: overTheLimit, login: 'dependabot[bot]' }],
  [
    'has the old headings and was opened before the limit',
    { body: `## Product gaps left\n\n${overTheLimit}`, createdAt: '2026-12-28T00:00:00Z' },
  ],
])('when the description %s', (_what, pullRequest) => {
  it('passes', () => {
    expect(check(pullRequest).status).toBe(0);
  });
});

describe('when a later PR uses the old headings', () => {
  it('still counts the words', () => {
    expect(check({ body: `## Product gaps left\n\n${overTheLimit}` }).status).toBe(1);
  });
});

describe.each([
  ['a picture', `![${overTheLimit}](a.png)`],
  ['an image tag', `<img src="a.png" alt="${overTheLimit}">`],
  ['a link address', `[x](https://example.com/${'a/ '.repeat(400)})`],
  ['an HTML comment', `<!-- ${overTheLimit} -->`],
  ['a collapsed block', `<details><summary>For review</summary>\n\n${overTheLimit}\n</details>`],
  ['the attribution lines', '🤖 Generated with [Claude Code](x)\n\nhttps://claude.ai/code/session_1'],
])('when the description has %s beside 399 words', (_what, extra) => {
  it('leaves it out of the count', () => {
    expect(check({ body: `${'word '.repeat(399)}\n\n${extra}` }).status).toBe(0);
  });
});

describe.each([
  ['`<details>` in inline code', 'Put it in a `<details>` block.', '</details>'],
  ['`<!--` in inline code', 'The template has a `<!--` comment.', '-->'],
  ['`<details>` starting a line of inline code over two lines', 'Use `the\n<details>` tag.', '</details>'],
  ['`<details>` in a code fence', '```html\n<details>\n```', '</details>'],
  ['`<!--` in a code fence', '~~~\n<!--\n~~~', '-->'],
  ['`<details>` in the middle of a line', 'Put it in a <details> block.', '</details>'],
  ['an unclosed tag', 'Run it with <scratchpad', 'then >'],
])('when the description has %s before 401 words', (_what, mention, closingTag) => {
  it('counts them', () => {
    expect(check({ body: `${mention}\n\n${overTheLimit}\n\n${closingTag}` }).status).toBe(1);
  });
});
