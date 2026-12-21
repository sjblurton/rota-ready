import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const script = path.join(import.meta.dirname, 'base-web-report.mjs');

function report(input) {
  return spawnSync('node', [script, 'origin/main'], { input, encoding: 'utf8' });
}

describe('base-web-report', () => {
  describe('when the typecheck found no errors', () => {
    let result;

    beforeEach(() => {
      result = report('');
    });

    it('prints nothing', () => {
      expect(result.stdout).toBe('');
    });
  });

  describe('when the base web app reads a property the PR removed', () => {
    let result;

    beforeEach(() => {
      result = report(
        [
          "src/venues/venue-card.tsx(12,30): error TS2339: Property 'timezone' does not exist on type '{ id: string; }'.",
          '  continuation line of the same error',
          "src/staff/staff-list.tsx(8,5): error TS2322: Type 'string' is not assignable to type 'number'.",
        ].join('\n'),
      );
    });

    it('names each file in the base web app with its error', () => {
      expect(result.stdout).toContain(
        "apps/web/src/venues/venue-card.tsx:12 Property 'timezone' does not exist on type '{ id: string; }'.",
      );
      expect(result.stdout).toContain(
        "apps/web/src/staff/staff-list.tsx:8 Type 'string' is not assignable to type 'number'.",
      );
    });

    it('fails', () => {
      expect(result.status).toBe(1);
    });

    it('names the base branch', () => {
      expect(result.stdout).toContain("origin/main's web app");
    });

    it('tells the reader to keep the old field and remove it in a follow-up PR', () => {
      expect(result.stdout).toContain('Keep the old field or endpoint');
      expect(result.stdout).toContain('follow-up PR');
    });

    it('links to the docs section', () => {
      expect(result.stdout).toContain(
        'docs/adr/0006-hosting-on-render-with-migrations-from-github-actions.md#api-changes-are-checked-against-the-running-web-app',
      );
    });
  });

  describe('when only files outside the web app have errors', () => {
    let result;

    beforeEach(() => {
      result = report("../../packages/shared/src/venue/venue.ts(3,10): error TS2307: Cannot find module 'zod'.\n");
    });

    it('passes', () => {
      expect(result.status).toBe(0);
    });

    it('warns that the errors do not mean an API change broke the web app', () => {
      expect(result.stdout).toContain("these errors aren't in the web app, so they don't mean an API change broke it");
      expect(result.stdout).toContain("packages/shared/src/venue/venue.ts:3 Cannot find module 'zod'.");
    });

    it('does not tell the reader to keep an old field', () => {
      expect(result.stdout).not.toContain('Keep the old field or endpoint');
    });
  });

  describe('when the web app and another folder both have errors', () => {
    let result;

    beforeEach(() => {
      result = report(
        [
          "src/venues/venue-card.tsx(12,30): error TS2339: Property 'timezone' does not exist on type '{ id: string; }'.",
          "../../packages/shared/src/venue/venue.ts(3,10): error TS2307: Cannot find module 'zod'.",
        ].join('\n'),
      );
    });

    it('fails', () => {
      expect(result.status).toBe(1);
    });

    it('lists both', () => {
      expect(result.stdout).toContain('apps/web/src/venues/venue-card.tsx:12');
      expect(result.stdout).toContain('packages/shared/src/venue/venue.ts:3');
    });
  });
});
