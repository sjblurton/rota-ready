import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'supabase-settings.mjs');

describe('supabase-settings', () => {
  let root;
  let checkout;
  let env;

  function write(file, content) {
    writeFileSync(path.join(root, file), content);
  }

  function run(folder, ...scriptArguments) {
    return spawnSync(process.execPath, [script, ...scriptArguments], {
      cwd: folder,
      env,
      encoding: 'utf8',
      timeout: 5000,
    });
  }

  function git(...gitArguments) {
    spawnSync('git', gitArguments, { cwd: checkout, env });
  }

  function program(name, body) {
    write(`bin/${name}`, `#!/bin/sh\n${body}\n`);
    chmodSync(path.join(root, 'bin', name), 0o755);
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'supabase-settings-'));
    checkout = path.join(root, 'checkout');
    env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')));
    env.PATH = `${path.join(root, 'bin')}:${env.PATH}`;
    env.CONTAINER = path.join(root, 'container');
    mkdirSync(path.join(root, 'bin'));
    mkdirSync(path.join(checkout, 'supabase', 'templates'), { recursive: true });
    write('checkout/supabase/config.toml', 'project_id = "app"\n');
    write('checkout/supabase/templates/recovery.html', 'Reset');
    program('docker', 'cat "$CONTAINER" 2>/dev/null || true');
    program('supabase', '[ -f "$CONTAINER" ] || echo "first running" > "$CONTAINER"');
    git('init', '-q');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@example.com', 'commit', '-qm', 'settings');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when Supabase was started through db:start', () => {
    beforeEach(() => {
      run(checkout, 'start');
    });

    it('does not warn about db:start in the main checkout', () => {
      expect(run(checkout, 'start').stderr).toBe('');
    });

    it('says nothing while the settings are unchanged', () => {
      expect(run(checkout, 'check').stderr).toBe('');
    });

    describe('when a template changes', () => {
      beforeEach(() => {
        write('checkout/supabase/templates/recovery.html', 'Reset your password');
      });

      it('names the file and the commands, and carries on', () => {
        const { stderr, status } = run(checkout, 'check');

        expect(stderr).toContain('supabase/templates/recovery.html');
        expect(stderr).toContain('pnpm db:stop && pnpm db:start');
        expect(status).toBe(0);
      });

      it('still warns after db:start on the running Supabase', () => {
        run(checkout, 'start');

        expect(run(checkout, 'check').stderr).toContain('recovery.html');
      });

      it('stops warning once Supabase is restarted', () => {
        rmSync(env.CONTAINER);
        run(checkout, 'start');

        expect(run(checkout, 'check').stderr).toBe('');
      });

      it('says nothing when Supabase is stopped', () => {
        write('container', 'first exited');

        expect(run(checkout, 'check').stderr).toBe('');
      });

      it('says nothing when Supabase was since started another way', () => {
        write('container', 'second running');

        expect(run(checkout, 'check').stderr).toBe('');
      });

      it('says nothing and carries on when Docker fails', () => {
        program('docker', 'exit 127');

        expect(run(checkout, 'check')).toMatchObject({ stderr: '', status: 0 });
      });
    });

    describe('when another worktree has different settings', () => {
      let worktree;

      beforeEach(() => {
        worktree = path.join(root, 'worktree');
        git('worktree', 'add', '-q', '--detach', worktree);
        write('worktree/supabase/config.toml', 'project_id = "app"\n[auth]\n');
      });

      it('warns there that Supabase is shared', () => {
        const { stderr } = run(worktree, 'check');

        expect(stderr).toContain('supabase/config.toml');
        expect(stderr).toContain('check this branch out in the main checkout');
      });

      it('gives no restart command there', () => {
        expect(run(worktree, 'check').stderr).not.toContain('pnpm db:');
      });

      it('warns against starting Supabase from there', () => {
        expect(run(worktree, 'start').stderr).toContain('start it from the main checkout');
      });

      it('says nothing in the checkout Supabase was started from', () => {
        expect(run(checkout, 'check').stderr).toBe('');
      });
    });
  });

  describe('when Supabase was already running before db:start was ever recorded', () => {
    beforeEach(() => {
      write('container', 'first running');
      run(checkout, 'start');
      write('checkout/supabase/config.toml', 'project_id = "app"\n[auth]\n');
    });

    it('says nothing', () => {
      expect(run(checkout, 'check').stderr).toBe('');
    });
  });

  describe('when another start replaced the recorded Supabase', () => {
    beforeEach(() => {
      run(checkout, 'start');
      write('container', 'second running');
      write('checkout/supabase/config.toml', 'project_id = "app"\n[auth]\n');
      run(checkout, 'start');
      write('checkout/supabase/templates/recovery.html', 'Reset your password');
    });

    it('records no guess about it', () => {
      expect(run(checkout, 'check').stderr).toBe('');
    });
  });

  describe('when the first try fails while its containers carry on, and a second succeeds', () => {
    beforeEach(() => {
      program('supabase', 'echo "first created" > "$CONTAINER"; exit 1');
      run(checkout, 'start');
      program('supabase', 'echo "first running" > "$CONTAINER"');
    });

    describe('when a file changes after both tries', () => {
      beforeEach(() => {
        run(checkout, 'start');
        write('checkout/supabase/templates/recovery.html', 'Reset your password');
      });

      it('warns', () => {
        expect(run(checkout, 'check').stderr).toContain('recovery.html');
      });
    });

    describe('when a file changes between the tries', () => {
      beforeEach(() => {
        write('checkout/supabase/templates/recovery.html', 'Reset your password');
        run(checkout, 'start');
      });

      it('warns, because the record holds what the first try started with', () => {
        expect(run(checkout, 'check').stderr).toContain('recovery.html');
      });
    });
  });

  describe('when supabase start fails', () => {
    beforeEach(() => {
      program('supabase', 'exit 7');
    });

    it('exits with its code', () => {
      expect(run(checkout, 'start').status).toBe(7);
    });
  });
});
