import { describe, expect, it } from 'vitest';
import { neighbourOf } from './neighbour-of';

const rows = [{ id: 'first' }, { id: 'middle' }, { id: 'last' }];

describe('when a row in the middle goes', () => {
  it('picks the row after it', () => {
    expect(neighbourOf(rows, 'middle')).toEqual({ id: 'last' });
  });
});

describe('when the last row goes', () => {
  it('picks the row before it', () => {
    expect(neighbourOf(rows, 'last')).toEqual({ id: 'middle' });
  });
});

describe('when the only row goes', () => {
  it('picks none', () => {
    expect(neighbourOf([{ id: 'only' }], 'only')).toBeUndefined();
  });
});
