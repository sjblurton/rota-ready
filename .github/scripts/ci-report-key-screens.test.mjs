import { describe, expect, it } from 'vitest';
import { keyScreenLines } from './ci-report-key-screens.mjs';

const repositoryUrl = 'https://github.com/o/r';
const commit = 'c'.repeat(40);

function lines(summary) {
  return keyScreenLines({ summary, repositoryUrl, headSha: commit }).join('\n');
}

describe('keyScreenLines', () => {
  describe('when the key screens did not run', () => {
    it('says so in one line', () => {
      expect(keyScreenLines({ summary: undefined })).toEqual(["The key screens didn't run on this run."]);
    });
  });

  describe('when no key screen changed', () => {
    it('says so in one line', () => {
      const summary = { outcome: 'unchanged', commit: null, thisRun: [], sinceBase: [] };
      expect(keyScreenLines({ summary })).toEqual(['No key screen changed.']);
    });
  });

  describe('when CI committed a changed screen', () => {
    const change = { status: 'M', path: 'apps/web/e2e/__screens__/rota.png', screen: 'rota' };
    const report = lines({ outcome: 'pushed', commit, thisRun: [change], sinceBase: [change] });

    it('links the commit', () => {
      expect(report).toContain(`[ccccccc](${repositoryUrl}/commit/${commit})`);
    });

    it('lists the screen with its change', () => {
      expect(report).toContain(
        `| [rota](${repositoryUrl}/blob/${commit}/apps/web/e2e/__screens__/rota.png) | changed |`,
      );
    });
  });

  describe('when a removed screen is listed', () => {
    it('does not link it', () => {
      const change = { status: 'D', path: 'apps/web/e2e/__screens__/old.png', screen: 'old' };
      const report = lines({ outcome: 'pushed', commit, thisRun: [], sinceBase: [change] });
      expect(report).toContain('| old | removed |');
    });
  });
});
