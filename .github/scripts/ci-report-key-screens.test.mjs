import { describe, expect, it } from 'vitest';
import { keyScreenLines } from './ci-report-key-screens.mjs';

const repositoryUrl = 'https://github.com/o/r';
const commit = 'c'.repeat(40);

function lines(summary) {
  return keyScreenLines({ summary, repositoryUrl, headSha: commit }).join('\n');
}

describe('keyScreenLines', () => {
  describe('when the key screens did not run', () => {
    it('shows nothing', () => {
      expect(keyScreenLines({ summary: undefined })).toEqual([]);
    });
  });

  describe('when no key screen changed', () => {
    it('shows nothing', () => {
      const summary = { outcome: 'unchanged', commit: null, thisRun: [], sinceBase: [] };
      expect(keyScreenLines({ summary })).toEqual([]);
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

  describe('when a dependency update changed a screen', () => {
    const change = { status: 'M', path: 'apps/web/e2e/__screens__/rota.png', screen: 'rota' };
    const report = lines({ outcome: 'needs-accepting', commit: null, thisRun: [change], sinceBase: [change] });

    it('says how to accept it', () => {
      expect(report).toContain('add the `accept-screens` label');
    });

    it('lists it without linking a picture CI never committed', () => {
      expect(report).toContain('| rota | changed |');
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
