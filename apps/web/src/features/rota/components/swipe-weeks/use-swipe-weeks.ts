import { useNavigate } from '@tanstack/react-router';
import { useRef, useSyncExternalStore, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWeekBeside } from '@/features/rota/hooks/week-beside/week-beside';
import { useSwipingOffHolds } from '@/features/rota/hooks/swiping-off/swiping-off';
import { isAtScreenEdge, swipeDirectionOf, type SwipeDirection, type SwipePoint } from './swipe-direction';
import { startsOnSidewaysControl } from './starts-on-sideways-control';

const ZOOMED_IN_SCALE = 1.05;

interface StartedSwipe {
  pointerId: number;
  point: SwipePoint;
}

function useChangeWeek({ venueId, departmentId, weekStart }: RotaRef) {
  const weekBeside = useWeekBeside(weekStart);
  const navigate = useNavigate();
  return (direction: SwipeDirection) => {
    void navigate({
      to: '/venues/$venueId/rota/$weekStart',
      params: { venueId, weekStart: weekBeside(direction) },
      search: { department: departmentId },
    });
  };
}

function watchZoom(notify: () => void) {
  const viewport = window.visualViewport;
  if (!viewport) {
    return () => undefined;
  }
  viewport.addEventListener('resize', notify);
  return () => viewport.removeEventListener('resize', notify);
}

function isZoomedInNow() {
  return (window.visualViewport?.scale ?? 1) > ZOOMED_IN_SCALE;
}

function useIsZoomedIn() {
  return useSyncExternalStore(watchZoom, isZoomedInNow, () => false);
}

function pointOf(event: PointerEvent) {
  return { x: event.clientX, y: event.clientY, at: event.timeStamp };
}

type UseSwipeGestureArguments = {
  onSwipe: (direction: SwipeDirection) => void;
  isZoomedIn: boolean;
  swipingOffHolds: RefObject<number>;
};

function useSwipeGesture({ onSwipe, isZoomedIn, swipingOffHolds }: UseSwipeGestureArguments) {
  const started = useRef<StartedSwipe | null>(null);
  const swipedPointerId = useRef<number | null>(null);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse') {
      return;
    }
    started.current = null;
    swipedPointerId.current = null;
    if (isZoomedIn || !event.isPrimary) {
      return;
    }
    const area = event.currentTarget;
    const target = event.target;
    if (
      !(target instanceof Element) ||
      !area.contains(target) ||
      swipingOffHolds.current > 0 ||
      startsOnSidewaysControl({ target, area })
    ) {
      return;
    }
    const point = pointOf(event);
    if (isAtScreenEdge({ x: point.x, screenWidth: window.innerWidth })) {
      return;
    }
    started.current = { pointerId: event.pointerId, point };
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const began = started.current;
    if (!began || began.pointerId !== event.pointerId) {
      return;
    }
    started.current = null;
    const direction = swipeDirectionOf({ start: began.point, end: pointOf(event) });
    if (!direction) {
      return;
    }
    swipedPointerId.current = event.pointerId;
    onSwipe(direction);
  }

  function onPointerCancel() {
    started.current = null;
  }

  function onClickCapture(event: MouseEvent<HTMLElement>) {
    const click = event.nativeEvent;
    if (!(click instanceof globalThis.PointerEvent) || click.pointerId !== swipedPointerId.current) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return { onPointerDown, onPointerUp, onPointerCancel, onClickCapture };
}

export function useSwipeWeeks(rotaRef: RotaRef) {
  const isZoomedIn = useIsZoomedIn();
  const { holds, holdSwipingOff } = useSwipingOffHolds();
  const handlers = useSwipeGesture({ onSwipe: useChangeWeek(rotaRef), isZoomedIn, swipingOffHolds: holds });
  const touchActionClassName = isZoomedIn ? 'touch-manipulation' : 'touch-pan-y touch-pinch-zoom';
  return { handlers, touchActionClassName, holdSwipingOff };
}
