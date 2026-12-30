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
const documentation = 'Docs: not built yet, so there is nothing to run';
const quickLook = 'Browser, quick look: not built yet, so there is nothing to run';
const fullTest = 'Browser, full test: not built yet, so there is nothing to run';

const component = 'apps/web/src/features/rota/components/rota-page/rota-page.tsx';

describe('when an agent asks which reviewers a PR needs', () => {
  let root;

  function answerFor(files) {
    const listed = files.map((file) => (typeof file === 'string' ? { filename: file, changes: 1 } : file));
    writeFileSync(path.join(root, 'files.json'), JSON.stringify([listed]));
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
    writeFileSync(gh, '#!/bin/sh\necho "$@" > "$(dirname "$0")/asked"\ncat "$(dirname "$0")/files.json"\n');
    chmodSync(gh, 0o755);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('asks GitHub for every page of that PR', () => {
    answerFor(['README.md']);
    expect(readFileSync(path.join(root, 'asked'), 'utf8')).toContain(
      '--paginate --slurp repos/{owner}/{repo}/pulls/12',
    );
  });

  it.each([
    ['API code', ['apps/api/src/app.ts'], [bugs, standards]],
    ['an API test', ['apps/api/src/__test__/rota.test.ts'], [bugs, tests]],
    ['a page of docs', ['docs/hosting.md', '.claude/skills/go/SKILL.md'], [documentation]],
    ['a picture in the docs', ['docs/images/rota.webp'], ['No reviewer goes on this PR.']],
    ['a web component', [{ filename: component, patch: '+  <h1>Rota</h1>', changes: 1 }], [bugs, standards, quickLook]],
    ['the wording', ['apps/web/src/i18n/locales/en.json'], [bugs, standards, quickLook]],
    ['the styles', ['apps/web/src/index.css'], [bugs, standards, quickLook]],
    ['a help picture', ['apps/web/e2e/__screens__/help/build-a-week/step-1.png'], [quickLook]],
    ['a web hook', ['apps/web/src/features/rota/hooks/use-week.ts'], [bugs, standards, fullTest]],
    ["the web app's packages", ['apps/web/package.json', 'pnpm-lock.yaml'], [bugs, standards, fullTest]],
    ['the shared package', ['packages/shared/src/time/week.ts'], [bugs, standards, fullTest]],
    ['only the lock file', ['pnpm-lock.yaml'], [bugs, standards, fullTest]],
    ["the API's packages", ['apps/api/package.json', 'pnpm-lock.yaml'], [bugs, standards]],
    ['only a web test', ['apps/web/src/lib/dates.test.ts'], [bugs, tests]],
  ])('answers for %s', (_what, files, lines) => {
    expect(answerFor(files)).toEqual(lines);
  });

  it.each([
    ['a click handler', '+  <Button onClick={() => remove(id)}>'],
    ['a hook call', '-  const [open, setOpen] = useState(false);'],
    ['a query', '+  const { data } = useSuspenseQuery(rotaQuery(week));'],
  ])('asks for a full test when a component changes %s', (_what, patch) => {
    expect(answerFor([{ filename: component, patch, changes: 1 }])).toContain(fullTest);
  });

  it.each([
    ['its wording call', "+  const { t } = useTranslation();\n+  <p>{t('rota.title')}</p>"],
    ['its classes', '-  <div className="gap-2">\n+  <div className="gap-4">'],
    ['lines beside a handler it leaves alone', '   <Button onClick={remove}>\n+    <Trash />'],
  ])('asks for a quick look when a component changes %s', (_what, patch) => {
    expect(answerFor([{ filename: component, patch, changes: 1 }])).toContain(quickLook);
  });

  it('asks for a full test when GitHub gives no patch for a changed component', () => {
    expect(answerFor([{ filename: component, changes: 900 }])).toContain(fullTest);
  });
});
