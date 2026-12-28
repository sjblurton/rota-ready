import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const root = path.join(import.meta.dirname, '../..');
const script = path.join(import.meta.dirname, 'lint-changed.sh');
const eslintConfig = `export default [
  { ignores: ['vendored/**', 'eslint.config.js'] },
  { rules: { 'no-unused-vars': 'error', 'no-console': 'warn' } },
];
`;
const clean = 'export const limit = 5;\n';
const unused = 'const unused = 5;\n';

describe('lint-changed', { timeout: 30_000 }, () => {
  let checkout;

  function git(...gitArguments) {
    return spawnSync('git', gitArguments, { cwd: checkout, encoding: 'utf8' });
  }

  function write(file, content) {
    mkdirSync(path.dirname(path.join(checkout, file)), { recursive: true });
    writeFileSync(path.join(checkout, file), content);
  }

  function commitLintError(file) {
    write(file, unused);
    git('add', '--', file);
    git('commit', '-q', '-m', 'work');
  }

  function lintChanged(directory = '.') {
    const result = spawnSync(script, {
      cwd: path.join(checkout, directory),
      encoding: 'utf8',
      env: { ...process.env, PATH: `${path.join(root, 'node_modules/.bin')}:${process.env.PATH}` },
    });
    return { status: result.status, output: result.stdout + result.stderr };
  }

  beforeEach(() => {
    checkout = mkdtempSync(path.join(tmpdir(), 'lint-changed-'));
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Someone');
    git('config', 'user.email', 'someone@example.com');
    symlinkSync(path.join(root, 'node_modules'), path.join(checkout, 'node_modules'));
    write('.gitignore', 'node_modules\nbuilt/\n');
    write('package.json', '{ "type": "module" }\n');
    write('eslint.config.js', eslintConfig);
    write('old.js', unused);
    write('limit.js', clean);
    git('add', '.');
    git('commit', '-q', '-m', 'main');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('switch', '-q', '-c', 'work');
  });

  afterEach(() => {
    rmSync(checkout, { recursive: true, force: true });
  });

  describe.each([
    ['a new file that is not staged', () => write('a folder/new [1].js', unused), 'new [1].js'],
    ['a tracked file edited and not staged', () => write('limit.js', unused), 'limit.js'],
    [
      'a staged file',
      () => {
        write('staged.js', unused);
        git('add', 'staged.js');
      },
      'staged.js',
    ],
    ['a file committed on the branch', () => commitLintError('committed.js'), 'committed.js'],
    ['a file with only a warning', () => write('warned.js', `${clean}console.log(limit);\n`), 'warned.js'],
  ])('when %s has a lint problem', (_situation, change, file) => {
    let result;

    beforeEach(() => {
      change();
      result = lintChanged();
    });

    it('exits with an error', () => {
      expect(result.status).not.toBe(0);
    });

    it('names the file', () => {
      expect(result.output).toContain(file);
    });

    it('leaves alone a file that has not changed', () => {
      expect(result.output).not.toContain('old.js');
    });
  });

  describe('when it runs from a folder inside the checkout', () => {
    it('still finds a new file at the top', () => {
      write('a folder/fine.js', clean);
      write('new.js', unused);

      expect(lintChanged('a folder').output).toContain('new.js');
    });
  });

  describe('when main has moved on since the branch started', () => {
    it('leaves the files only main changed', () => {
      git('switch', '-q', 'main');
      commitLintError('limit.js');
      git('update-ref', 'refs/remotes/origin/main', 'HEAD');
      git('switch', '-q', 'work');

      expect(lintChanged().status).toBe(0);
    });
  });

  describe.each([
    ['nothing has changed', () => {}],
    ['a changed file is deleted', () => rmSync(path.join(checkout, 'old.js'))],
    ['git ignores the new file', () => write('built/new.js', unused)],
    ['ESLint ignores the new file', () => write('vendored/new.js', unused)],
    ['the new file is not one ESLint reads', () => write('notes.md', '# Notes\n')],
  ])('when %s', (_situation, change) => {
    it('passes', () => {
      change();

      expect(lintChanged().status).toBe(0);
    });
  });

  describe('when a file has a count of suppressed errors left over', () => {
    const { lint } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).scripts;

    function lintEverything() {
      const [command] = lint.split(' && ', 1);
      return spawnSync(command, {
        cwd: checkout,
        shell: true,
        encoding: 'utf8',
        env: { ...process.env, PATH: `${path.join(root, 'node_modules/.bin')}:${process.env.PATH}` },
      }).status;
    }

    beforeEach(() => {
      git('switch', '-q', 'main');
      write('old.js', unused);
      write('eslint-suppressions.json', '{ "old.js": { "no-unused-vars": { "count": 2 } } }\n');
      git('add', '.');
      git('commit', '-q', '-m', 'two tidied');
      git('update-ref', 'refs/remotes/origin/main', 'HEAD');
      git('switch', '-q', '-c', 'next');
    });

    it('passes the full lint, so main still deploys', () => {
      expect(lintEverything()).toBe(0);
    });

    it('passes a branch that leaves the file alone', () => {
      expect(lintChanged().status).toBe(0);
    });

    it('fails a branch that changes the file', () => {
      write('old.js', `${unused}// more\n`);

      expect(lintChanged().output).toContain('suppressions left');
    });
  });

  describe('when there is no origin/main to compare with', () => {
    it('exits with an error', () => {
      git('update-ref', '-d', 'refs/remotes/origin/main');

      expect(lintChanged().status).not.toBe(0);
    });
  });
});
