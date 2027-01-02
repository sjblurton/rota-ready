import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'pr-reviewers.mjs');

const bugs = 'Bugs and spec: run the `code-review` skill with 12';
const standards = 'Code standards: run the `standards-review` skill with 12';
const tests = 'Tests: run the `tests-review` skill with 12';
const documentation = 'Docs: run the `docs-review` skill with 12';
const quickLook = 'Browser, quick look: run the `browser-review` skill with 12';
const fullTest = 'Browser, full test: run the `browser-review` skill with 12';

const blastRadius = 'Blast radius: run the `blast-radius-review` skill with 12';

const dependencyChange = (app) => ({ filename: `${app}/package.json`, patch: '+    "zod": "^4.7.0",', changes: 1 });

const component = 'apps/web/src/features/rota/components/rota-page/rota-page.tsx';

describe('when an agent asks which reviewers a PR needs', () => {
  let root;

  function answerFor(files, { labels = [], body = '' } = {}) {
    const listed = files.map((file) => (typeof file === 'string' ? { filename: file, changes: 1 } : file));
    writeFileSync(path.join(root, 'files.json'), JSON.stringify([listed]));
    writeFileSync(
      path.join(root, 'details.json'),
      JSON.stringify({
        base: { repo: { owner: { login: 'owner' } } },
        user: { login: 'owner' },
        body,
        labels: labels.map((name) => ({ name })),
      }),
    );
    const { stdout } = spawnSync('node', [script, '12'], {
      cwd: root,
      encoding: 'utf8',
      env: { ...process.env, PATH: `${root}${path.delimiter}${process.env.PATH}` },
    });
    return stdout.trim().split('\n');
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'reviewers-'));
    const gh = path.join(root, 'gh');
    writeFileSync(
      gh,
      [
        '#!/bin/sh',
        'here="$(dirname "$0")"',
        'echo "$@" >> "$here/asked"',
        'case "$*" in',
        '  */files*) cat "$here/files.json" ;;',
        `  */compare/*) echo '{"merge_base_commit":{"sha":"fork-point"}}' ;;`,
        `  */en.json*) echo '{}' ;;`,
        '  */contents/*) cat "$here/lock.yaml" ;;',
        '  *) cat "$here/details.json" ;;',
        'esac',
        '',
      ].join('\n'),
    );
    chmodSync(gh, 0o755);
    writeFileSync(
      path.join(root, 'lock.yaml'),
      'importers:\n  apps/api:\n    dependencies:\n      express:\n        version: 5.3.0\n',
    );
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when the PR is looked up', () => {
    beforeEach(() => {
      answerFor(['README.md']);
    });

    it('asks GitHub for every page of that PR', () => {
      expect(readFileSync(path.join(root, 'asked'), 'utf8')).toContain(
        '--paginate --slurp repos/{owner}/{repo}/pulls/12',
      );
    });
  });

  describe.each([
    ['API code', ['apps/api/src/lib/clock.ts'], [bugs, standards]],
    ['the database', ['apps/api/prisma/schema.prisma'], [bugs, standards, blastRadius]],
    ['an API test', ['apps/api/src/__test__/rota.test.ts'], [bugs, tests]],
    ['a page of docs', ['docs/hosting.md', 'README.md'], [documentation]],
    ['a skill', ['.claude/skills/go/SKILL.md'], [bugs, documentation]],
    ["the agents' rules", ['docs/agents/domain.md'], [bugs, documentation]],
    ['the coding standards', ['CODING_STANDARDS.md'], [bugs, documentation]],
    ['an HTML mock-up', ['docs/mockups/rota/phone.html'], [bugs]],
    ['a page and an HTML mock-up', ['README.md', 'docs/mockups/rota/phone.html'], [bugs, documentation]],
    ['a page and a script under docs', ['README.md', 'docs/shots.ts'], [bugs, standards, documentation]],
    ['a page and the Claude settings', ['README.md', '.claude/settings.json'], [bugs, standards, documentation]],
    ['a page and a picture under docs', ['README.md', 'docs/images/rota.webp'], [documentation, quickLook]],
    ['the agent instructions', ['AGENTS.md'], [bugs, documentation]],
    ['a picture in the docs', ['docs/images/rota.webp'], [quickLook]],
    ['a picture beside a skill', ['.claude/skills/go/flow.png'], [quickLook]],
    ['a picture the site serves', ['apps/web/public/icon.svg'], [quickLook]],
    ['a help picture', ['apps/web/e2e/__screens__/help/build-a-week/step-1.png'], [quickLook]],
    ['a web component', [{ filename: component, patch: '+  <h1>Rota</h1>', changes: 1 }], [bugs, standards, quickLook]],
    ['the wording', ['apps/web/src/i18n/locales/en.json'], [bugs, standards, quickLook]],
    ['the styles', ['apps/web/src/index.css'], [bugs, standards, quickLook]],
    ['a web hook', ['apps/web/src/features/rota/hooks/use-week.ts'], [bugs, standards, fullTest]],
    ["the web app's packages", [dependencyChange('apps/web'), 'pnpm-lock.yaml'], [bugs, standards, fullTest]],
    ['the shared package', ['packages/shared/src/time/week.ts'], [bugs, standards, fullTest]],
    ['only the lock file', ['pnpm-lock.yaml'], [bugs, standards, fullTest]],
    ["the API's packages", [dependencyChange('apps/api'), 'pnpm-lock.yaml'], [bugs, standards]],
    ['only a web test', ['apps/web/src/lib/dates.test.ts'], [bugs, tests]],
    ["the journey's config", ['apps/web/playwright.config.ts'], [bugs, standards]],
    ["the browser reviewer's config", ['apps/web/playwright.browser-review.config.ts'], [bugs, standards]],
    ["the key screens' config", ['apps/web/playwright.screens.config.ts'], [bugs, standards]],
    ["the README pictures' config", ['apps/web/playwright.screenshots.config.ts'], [bugs, standards]],
    ["the shared package's test config", ['packages/shared/vitest.config.ts'], [bugs, standards]],
    [
      'a test config and a web file',
      ['apps/web/playwright.config.ts', 'apps/web/src/main.ts'],
      [bugs, standards, fullTest],
    ],
    ["the web app's build config", ['apps/web/vite.config.ts'], [bugs, standards, fullTest, blastRadius]],
    ["the browser reviewer's program", ['apps/web/e2e/browser-review/report.ts'], [bugs, standards, tests]],
    ["the browser reviewer's tests", ['apps/web/e2e/browser-review/report.test.ts'], [bugs, tests]],
  ])('when the PR changes %s', (_what, files, lines) => {
    let answer;

    beforeEach(() => {
      answer = answerFor(files);
    });

    it('names its reviewers', () => {
      expect(answer).toEqual(lines);
    });
  });

  describe('when the PR carries the `merge with care` label', () => {
    let answer;

    beforeEach(() => {
      answer = answerFor(['docs/hosting.md'], { labels: ['merge with care'] });
    });

    it('asks for the blast radius check too', () => {
      expect(answer).toEqual([documentation, blastRadius]);
    });
  });

  const waiver =
    '## Left undone or unchecked\n\n- Leave: no `merge with care` label for `apps/api/prisma/migrations/1_a/migration.sql`, because it only renames.\n';
  const migration = 'apps/api/prisma/migrations/1_a/migration.sql';

  describe('when the description says why a risky file needs no care', () => {
    let answer;

    beforeEach(() => {
      answer = answerFor([migration], { body: waiver });
    });

    it('leaves out only the blast radius check', () => {
      expect(answer).toEqual([bugs, standards]);
    });
  });

  describe('when a PR with that line still has the label', () => {
    let answer;

    beforeEach(() => {
      answer = answerFor([migration], { body: waiver, labels: ['merge with care'] });
    });

    it('asks for the blast radius check', () => {
      expect(answer).toContain(blastRadius);
    });
  });

  describe.each([
    ['gains a click handler', { patch: '+  <Button onClick={() => remove(id)}>', changes: 1 }],
    ['changes a hook call', { patch: '-  const [open, setOpen] = useState(false);', changes: 1 }],
    ['changes a query', { patch: '+  const { data } = useSuspenseQuery(rotaQuery(week));', changes: 1 }],
    ['is too big for GitHub to give its patch', { changes: 900 }],
  ])('when a component %s', (_what, change) => {
    let answer;

    beforeEach(() => {
      answer = answerFor([{ filename: component, ...change }]);
    });

    it('asks for a full test', () => {
      expect(answer).toContain(fullTest);
    });
  });

  describe.each([
    ['its wording call', "+  const { t } = useTranslation();\n+  <p>{t('rota.title')}</p>"],
    ['its classes', '-  <div className="gap-2">\n+  <div className="gap-4">'],
    ['lines beside a handler it leaves alone', '   <Button onClick={remove}>\n+    <Trash />'],
  ])('when a component changes %s', (_what, patch) => {
    let answer;

    beforeEach(() => {
      answer = answerFor([{ filename: component, patch, changes: 1 }]);
    });

    it('asks for a quick look', () => {
      expect(answer).toContain(quickLook);
    });
  });
});
