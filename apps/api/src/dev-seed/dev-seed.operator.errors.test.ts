import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ErrorGroupDetail } from '@rota-ready/shared';
import { DEV_USER, startTestAppOnBusyVenue } from '#test/busy-venue-app.js';
import type { TestApp } from '#test/test-app.js';
import { allowSlowHooks } from '#test/slow-hooks.js';

const TODAY = '2026-01-07';
const NOW = '2026-01-07T12:00:00.000Z';

interface ErrorGroupRow {
  id: string;
  source: string;
  message: string;
  count: number;
}

allowSlowHooks();

describe('seeding the busy Venue for the dev User: what the Operator sees in errors', () => {
  let app: TestApp;

  async function asTheOperator(path: string) {
    return (await app.request('GET', path, { as: DEV_USER })).json();
  }

  beforeEach(async () => {
    app = await startTestAppOnBusyVenue(TODAY, { operatorEmails: [DEV_USER.email] });
    app.setClock(NOW);
  });

  afterEach(() => app.close());

  describe('when the dev User is the Operator', () => {
    let errors: ErrorGroupRow[];

    beforeEach(async () => {
      errors = (await asTheOperator('/api/operator/errors')) as ErrorGroupRow[];
    });

    it('lists one error group from each source, the most recently seen first', () => {
      expect(errors.map(({ source }) => source)).toEqual(['browser', 'staff_link', 'browser', 'api']);
    });

    it('counts each group by its occurrences', () => {
      expect(errors.map(({ count }) => count)).toEqual([5, 1, 3, 2]);
    });

    describe('when the Operator opens the browser error with a mapped stack', () => {
      let detail: ErrorGroupDetail;

      beforeEach(async () => {
        const [first] = errors;
        if (!first) {
          throw new Error('The seed has no error groups');
        }
        detail = (await asTheOperator(`/api/operator/errors/${first.id}`)) as ErrorGroupDetail;
      });

      it('shows the readable stack', () => {
        expect(detail).toMatchObject({ stackMapped: true, stack: expect.stringContaining('shift-cell.tsx') });
      });

      it('lists every occurrence', () => {
        expect(detail.occurrences).toHaveLength(5);
      });
    });
  });
});
