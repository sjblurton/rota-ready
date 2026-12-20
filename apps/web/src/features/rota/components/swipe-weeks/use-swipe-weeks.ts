import { useNavigate } from '@tanstack/react-router';
import { useRef, useSyncExternalStore, type MouseEvent, type PointerEvent } from 'react';
import { addDays } from '@rota-ready/shared';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { isAtScreenEdge, swipeDirectionOf, type SwipeDirection, type SwipePoint } from './swipe-direction';
import { startsOnSidewaysControl } from './starts-on-sideways-control';

const WEEK_OFFSET_DAYS = { previous: -7, next: 7 } as const;
const CLICK_AFTER_SWIPE_MS = 500;
const ZOOMED_IN_SCALE = 1.05;

interface StartedSwipe {
  pointerId: number;
  point: SwipePoint;
}

function useChangeWeek({ venueId, departmentId, weekStart }: RotaRef) {
  const navigate = useNavigate();
  return (direction: SwipeDirection) => {
    void navigate({
      to: '/venues/$venueId/rota/$weekStart',
      params: { venueId, weekStart: addDays(weekStart, WEEK_OFFSET_DAYS[direction]) },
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

function useSwipeGesture({
  onSwipe,
  isZoomedIn,
}: {
  onSwipe: (direction: SwipeDirection) => void;
  isZoomedIn: boolean;
}) {
  const started = useRef<StartedSwipe | null>(null);
  const fingersDown = useRef(new Set<number>());
  const swipeEndedAt = useRef<number | null>(null);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse') {
      return;
    }
    fingersDown.current.add(event.pointerId);
    started.current = null;
    if (isZoomedIn || fingersDown.current.size > 1) {
      return;
    }
    const area = event.currentTarget;
    const target = event.target;
    if (!(target instanceof Element) || !area.contains(target) || startsOnSidewaysControl({ target, area })) {
      return;
    }
    const point = pointOf(event);
    if (isAtScreenEdge({ x: point.x, screenWidth: window.innerWidth })) {
      return;
    }
    started.current = { pointerId: event.pointerId, point };
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    fingersDown.current.delete(event.pointerId);
    const began = started.current;
    if (!began || began.pointerId !== event.pointerId) {
      return;
    }
    started.current = null;
    const direction = swipeDirectionOf({ start: began.point, end: pointOf(event) });
    if (!direction) {
      return;
    }
    swipeEndedAt.current = event.timeStamp;
    onSwipe(direction);
  }

  function onPointerCancel(event: PointerEvent<HTMLElement>) {
    fingersDown.current.delete(event.pointerId);
    started.current = null;
  }

  function onClickCapture(event: MouseEvent<HTMLElement>) {
    const endedAt = swipeEndedAt.current;
    swipeEndedAt.current = null;
    if (endedAt === null || event.detail === 0 || event.timeStamp - endedAt > CLICK_AFTER_SWIPE_MS) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return { onPointerDown, onPointerUp, onPointerCancel, onClickCapture };
}

export function useSwipeWeeks(rotaRef: RotaRef) {
  const isZoomedIn = useIsZoomedIn();
  const handlers = useSwipeGesture({ onSwipe: useChangeWeek(rotaRef), isZoomedIn });
  const touchActionClassName = isZoomedIn ? 'touch-manipulation' : 'touch-pan-y touch-pinch-zoom';
  return { handlers, touchActionClassName };
}
