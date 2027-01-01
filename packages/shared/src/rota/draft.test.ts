import { beforeEach, describe, expect, it } from 'vitest';
import { draftEventSchema, type DraftEvent } from './draft.js';

describe('when an API from before this release finishes a draft', () => {
  let read: DraftEvent;

  beforeEach(() => {
    read = draftEventSchema.parse({ event: 'done', data: {} });
  });

  it('reads the reply as missing', () => {
    expect(read.data).toHaveProperty('reply', null);
  });
});
