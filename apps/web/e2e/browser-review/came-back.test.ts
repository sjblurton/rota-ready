import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sayTheTabCameBack } from './came-back.ts';

describe('when a tab comes back', () => {
  let heard: Event[];

  beforeEach(() => {
    heard = [];
    const page = new EventTarget();
    page.addEventListener('visibilitychange', (event) => {
      heard = [...heard, event];
    });
    vi.stubGlobal('document', page);
    sayTheTabCameBack();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('tells whoever listens on the document', () => {
    expect(heard).toHaveLength(1);
  });

  it('bubbles up to whoever listens on the window', () => {
    expect(heard.map(({ bubbles }) => bubbles)).toEqual([true]);
  });
});
