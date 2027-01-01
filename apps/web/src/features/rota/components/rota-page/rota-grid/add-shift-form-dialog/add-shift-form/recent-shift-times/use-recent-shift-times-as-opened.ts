import type { RecentShiftTimes } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  recentShiftTimesQuery,
  type RecentShiftTimesRef,
} from '@/features/rota/queries/recent-shift-times-queries/recent-shift-times-queries';

export function useRecentShiftTimesAsOpened(ref: RecentShiftTimesRef) {
  const { data, isPending, isFetching } = useQuery(recentShiftTimesQuery(ref));
  const [opened, setOpened] = useState<Record<string, RecentShiftTimes>>({});
  const asOpened = opened[ref.departmentId];
  if (data && !isFetching && !asOpened) {
    setOpened((previous) => ({ ...previous, [ref.departmentId]: data }));
  }
  return { recent: asOpened ?? data, isPending };
}
