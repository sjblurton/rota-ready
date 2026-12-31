import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'docs-only.sh');

describe('docs-only', () => {
  let checkout;

  function git(...gitArguments) {
    return spawnSync('git', gitArguments, { cwd: checkout, encoding: 'utf8' });
  }

  function commit(files) {
    for (const file of files) {
      mkdirSync(path.dirname(path.join(checkout, file)), { recursive: true });
      writeFileSync(path.join(checkout, file), 'changed\n');
    }
    git('add', '.');
    git('commit', '-q', '-m', 'work');
  }

  function scriptOutput(base = 'main') {
    return spawnSync(script, [base], { cwd: checkout, encoding: 'utf8' }).stdout.trim();
  }

  beforeEach(() => {
    checkout = mkdtempSync(path.join(tmpdir(), 'docs-only-'));
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Someone');
    git('config', 'user.email', 'someone@example.com');
    commit(['package.json']);
    git('switch', '-q', '-c', 'work');
  });

  afterEach(() => {
    rmSync(checkout, { recursive: true, force: true });
  });

  describe.each([
    ['a Markdown page', ['README.md']],
    ['a picture only the README shows', ['docs/images/draft-with-ai.gif']],
    ['a skill file', ['.claude/skills/go/notes.txt']],
  ])('when the branch changes %s', (_situation, files) => {
    let output;

    beforeEach(() => {
      commit(files);
      output = scriptOutput();
    });

    it('is docs only', () => {
      expect(output).toBe('docs_only=true');
    });
  });

  describe.each([
    ['the picture for shared links', ['docs/images/social-preview.png']],
    ['the picture on the landing page', ['docs/images/rota-grid.webp']],
    ['a page and the picture for shared links', ['README.md', 'docs/images/social-preview.png']],
    ['a .js script under docs', ['docs/mockups/menu.js']],
    ['a .mjs script under docs', ['docs/mockups/menu.mjs']],
    ['a .cjs script under docs', ['docs/mockups/menu.cjs']],
    ['a .ts script under docs', ['docs/mockups/menu.ts']],
    ['a .tsx script under docs', ['docs/mockups/menu.tsx']],
    ['app code', ['apps/web/index.html']],
  ])('when the branch changes %s', (_situation, files) => {
    let output;

    beforeEach(() => {
      commit(files);
      output = scriptOutput();
    });

    it('is not docs only', () => {
      expect(output).toBe('docs_only=false');
    });
  });

  describe.each(['docs/images/social-preview.png', 'docs/images/rota-grid.webp'])(
    'when the branch renames %s',
    (file) => {
      let output;

      beforeEach(() => {
        git('switch', '-q', 'main');
        commit([file]);
        git('switch', '-q', '-C', 'work');
        git('mv', file, 'docs/images/renamed.png');
        git('commit', '-q', '-m', 'renamed');
        output = scriptOutput();
      });

      it('is not docs only', () => {
        expect(output).toBe('docs_only=false');
      });
    },
  );

  describe('when the base is unknown', () => {
    let output;

    beforeEach(() => {
      commit(['README.md']);
      output = scriptOutput('gone');
    });

    it('is not docs only', () => {
      expect(output).toBe('docs_only=false');
    });
  });
});
