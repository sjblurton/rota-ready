import { describe, expect, it } from 'vitest';
import { isAtScreenEdge, swipeDirectionOf } from './swipe-direction';

function swipe({ sideways, upOrDown = 0, ms = 200 }: { sideways: number; upOrDown?: number; ms?: number }) {
  return swipeDirectionOf({
    start: { x: 200, y: 300, at: 1000 },
    end: { x: 200 + sideways, y: 300 + upOrDown, at: 1000 + ms },
  });
}

describe('when a finger moves across the grid', () => {
  it('goes to the next Week when it moves left', () => {
    expect(swipe({ sideways: -120 })).toBe('next');
  });

  it('goes to the previous Week when it moves right', () => {
    expect(swipe({ sideways: 120 })).toBe('previous');
  });

  it('stays on the Week when the movement is a small wobble during a tap', () => {
    expect(swipe({ sideways: -20, upOrDown: 5 })).toBeNull();
  });

  it('stays on the Week when the drag is mostly vertical', () => {
    expect(swipe({ sideways: -90, upOrDown: 200 })).toBeNull();
  });

  it('stays on the Week when the finger lingers, as in a slow drag', () => {
    expect(swipe({ sideways: -120, ms: 1500 })).toBeNull();
  });
});

describe('when a touch starts', () => {
  it.each([5, 380])('leaves a start at %i px of a 390 px screen to the phone', (x) => {
    expect(isAtScreenEdge({ x, screenWidth: 390 })).toBe(true);
  });

  it('takes a start in the middle of the screen', () => {
    expect(isAtScreenEdge({ x: 200, screenWidth: 390 })).toBe(false);
  });
});
