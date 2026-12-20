import { useNavigate } from '@tanstack/react-router';
import { useRef, type MouseEvent, type PointerEvent } from 'react';
import { addDays } from '@rota-ready/shared';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { isAtScreenEdge, swipeDirectionOf, type SwipeDirection, type SwipePoint } from './swipe-direction';

const WEEK_OFFSET_DAYS = { previous: -7, next: 7 } as const;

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

function pointOf(event: PointerEvent) {
  return { x: event.clientX, y: event.clientY, at: event.timeStamp };
}

function useSwipeGesture(onSwipe: (direction: SwipeDirection) => void) {
  const start = useRef<SwipePoint | null>(null);
  const swiped = useRef(false);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    swiped.current = false;
    start.current = null;
    if (
      event.pointerType === 'mouse' ||
      !(event.target instanceof Node) ||
      !event.currentTarget.contains(event.target)
    ) {
      return;
    }
    const point = pointOf(event);
    if (isAtScreenEdge({ x: point.x, screenWidth: window.innerWidth })) {
      return;
    }
    start.current = point;
  }

  function onPointerUp(event: PointerEvent<HTMLElement>) {
    const began = start.current;
    start.current = null;
    if (!began) {
      return;
    }
    const direction = swipeDirectionOf({ start: began, end: pointOf(event) });
    if (!direction) {
      return;
    }
    swiped.current = true;
    onSwipe(direction);
  }

  function onPointerCancel() {
    start.current = null;
  }

  function onClickCapture(event: MouseEvent<HTMLElement>) {
    if (!swiped.current) {
      return;
    }
    swiped.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return { onPointerDown, onPointerUp, onPointerCancel, onClickCapture };
}

export function useSwipeWeeks(rotaRef: RotaRef) {
  return useSwipeGesture(useChangeWeek(rotaRef));
}
