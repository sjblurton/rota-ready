import { addDays } from '@rota-ready/shared';
import { useRef } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRotaGridData } from '../../use-rota-grid-data/use-rota-grid-data';

type UseDayButtonsArguments = {
  rotaRef: RotaRef;
  today: string;
  date: string;
  onDateChange: (date: string) => void;
};

export function useDayButtons({ rotaRef, today, date, onDateChange }: UseDayButtonsArguments) {
  const { days } = useRotaGridData({ rotaRef, today });
  const previousButtonRef = useRef<HTMLButtonElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const isInWeek = (day: string) => days.some((each) => each.date === day);
  const previous = addDays(date, -1);
  const next = addDays(date, 1);

  function showPrevious() {
    if (!isInWeek(addDays(previous, -1))) {
      nextButtonRef.current?.focus();
    }
    onDateChange(previous);
  }

  function showNext() {
    if (!isInWeek(addDays(next, 1))) {
      previousButtonRef.current?.focus();
    }
    onDateChange(next);
  }

  return {
    previous,
    next,
    hasPreviousDay: isInWeek(previous),
    hasNextDay: isInWeek(next),
    previousButtonRef,
    nextButtonRef,
    showPrevious,
    showNext,
  };
}
