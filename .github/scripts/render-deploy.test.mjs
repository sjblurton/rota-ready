import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'render-deploy.sh');
const healthUrl = 'https://api.example/api/health';

const fakeCurl = `#!/usr/bin/env bash
for url; do :; done
case $url in
  https://hook.example/*) echo trigger >> "$CALLS" ;;
  https://api.render.com/*)
    echo status >> "$CALLS"
    status=update_in_progress
    [ "$(grep -c status "$CALLS")" -gt 1 ] && status=live
    echo '[{"deploy":{"status":"'"$status"'","createdAt":"9999-01-01T00:00:00Z","commit":{"id":"abc"}}}]'
    ;;
  *)
    kind=unbounded-request
    [[ " $* " == *' --max-time '* ]] && kind=request
    echo "$kind $url" >> "$CALLS"
    exit $((HEALTH_EXIT))
    ;;
esac
`;

describe('render-deploy', () => {
  let root;
  let result;

  function deploy({ keepAwakeUrl, env = {} } = {}) {
    return spawnSync(script, ['https://hook.example/deploy?key=1', 'srv-1', ...(keepAwakeUrl ? [keepAwakeUrl] : [])], {
      encoding: 'utf8',
      timeout: 10_000,
      env: {
        ...process.env,
        PATH: `${root}:${process.env.PATH}`,
        CALLS: path.join(root, 'calls'),
        GITHUB_SHA: 'abc',
        RENDER_API_KEY: 'test-key',
        ...env,
      },
    });
  }

  function calls() {
    return readFileSync(path.join(root, 'calls'), 'utf8').trim().split('\n');
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'render-deploy-'));
    writeFileSync(path.join(root, 'curl'), fakeCurl, { mode: 0o755 });
    writeFileSync(path.join(root, 'sleep'), '#!/usr/bin/env bash\n', { mode: 0o755 });
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  describe('when given a URL to keep awake', () => {
    beforeEach(() => {
      result = deploy({ keepAwakeUrl: healthUrl });
    });

    it('requests it before the deploy starts', () => {
      expect(calls().slice(0, 2)).toEqual([`request ${healthUrl}`, 'trigger']);
    });

    it('requests it again while waiting', () => {
      expect(calls().slice(2)).toEqual(['status', `request ${healthUrl}`, 'status']);
    });
  });

  describe('when the URL to keep awake fails to answer', () => {
    beforeEach(() => {
      result = deploy({ keepAwakeUrl: healthUrl, env: { HEALTH_EXIT: '28' } });
    });

    it('still waits until the deploy is live', () => {
      expect([result.status, result.stdout.trim().split('\n').at(-1)]).toEqual([0, 'srv-1 is live at abc']);
    });
  });

  describe('when given no URL to keep awake', () => {
    beforeEach(() => {
      result = deploy();
    });

    it('only calls the deploy hook and Render', () => {
      expect(calls()).toEqual(['trigger', 'status', 'status']);
    });
  });
});
