import { beforeEach, describe, expect, it } from 'vitest';
import { keptAnswer, type KeptAnswer } from './kept-answer';

const SAM = { staffMemberId: 'sam' };
const PAT = { staffMemberId: 'pat' };

describe('when an answer for Sam was kept', () => {
  let kept: KeptAnswer<string>;

  beforeEach(() => {
    kept = { request: SAM, answer: 'short rest' };
  });

  it("stays while Sam's new times have no answer", () => {
    expect(keptAnswer({ kept, request: SAM, answer: undefined })).toBe(kept);
  });

  it('is replaced by the next answer', () => {
    expect(keptAnswer({ kept, request: SAM, answer: 'enough rest' })?.answer).toBe('enough rest');
  });

  it('is dropped when Pat is chosen', () => {
    expect(keptAnswer({ kept, request: PAT, answer: undefined })).toBeNull();
  });

  it("is dropped when the form can't be saved", () => {
    expect(keptAnswer({ kept, request: null, answer: undefined })).toBeNull();
  });
});
