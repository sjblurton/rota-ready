import { beforeEach, describe, expect, it } from 'vitest';
import { draftEventSchema, type DraftEvent } from './draft.js';

describe.each(['done', 'stopped_early'] as const)(
  'when an API from before this release ends a draft with %s',
  (event) => {
    let read: DraftEvent;

    beforeEach(() => {
      read = draftEventSchema.parse({ event, data: {} });
    });

    it('reads the Shift Need count as unknown', () => {
      expect(read.data).toHaveProperty('unmetShiftNeeds', null);
    });
  },
);

describe('when an API from before this release finishes a draft', () => {
  let read: DraftEvent;

  beforeEach(() => {
    read = draftEventSchema.parse({ event: 'done', data: {} });
  });

  it('reads the reply as missing', () => {
    expect(read.data).toHaveProperty('reply', null);
  });
});
