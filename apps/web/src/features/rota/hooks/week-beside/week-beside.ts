import { useMatchRoute } from '@tanstack/react-router';
import { addDays } from '@rota-ready/shared';

const WEEK_OFFSET_DAYS = { previous: -7, next: 7 } as const;

export function useWeekBeside(weekShown: string) {
  const matchRoute = useMatchRoute();
  return (direction: keyof typeof WEEK_OFFSET_DAYS) => {
    const weekBeingLoaded = matchRoute({ to: '/venues/$venueId/rota/$weekStart', pending: true });
    const latestWeek = weekBeingLoaded ? weekBeingLoaded.weekStart : weekShown;
    return addDays(latestWeek, WEEK_OFFSET_DAYS[direction]);
  };
}
