const MINIMUM_SIDEWAYS_PX = 60;
const SIDEWAYS_TO_UP_RATIO = 1.5;
const MAXIMUM_SWIPE_MS = 800;
const SCREEN_EDGE_PX = 24;

export interface SwipePoint {
  x: number;
  y: number;
  at: number;
}

export type SwipeDirection = 'previous' | 'next';

interface SwipeInput {
  start: SwipePoint;
  end: SwipePoint;
}

type IsAtScreenEdgeArguments = { x: number; screenWidth: number };

export function isAtScreenEdge({ x, screenWidth }: IsAtScreenEdgeArguments) {
  return x < SCREEN_EDGE_PX || x > screenWidth - SCREEN_EDGE_PX;
}

export function swipeDirectionOf({ start, end }: SwipeInput): SwipeDirection | null {
  if (end.at - start.at > MAXIMUM_SWIPE_MS) {
    return null;
  }
  const sideways = end.x - start.x;
  const upOrDown = end.y - start.y;
  if (Math.abs(sideways) < MINIMUM_SIDEWAYS_PX || Math.abs(sideways) < Math.abs(upOrDown) * SIDEWAYS_TO_UP_RATIO) {
    return null;
  }
  if (sideways < 0) {
    return 'next';
  }
  return 'previous';
}
