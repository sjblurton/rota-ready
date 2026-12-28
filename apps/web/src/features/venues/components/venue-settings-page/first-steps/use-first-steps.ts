import { useQueries, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useRef, useState, type MouseEvent } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { openingHoursQuery } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';
import { hasStaffQuery } from './has-staff-query/has-staff-query';
import { publishedWeekQuery } from './published-week-query/published-week-query';

export type FirstStepKey = 'hours' | 'roles' | 'staff' | 'week';

const STEP_ORDER: FirstStepKey[] = ['hours', 'roles', 'staff', 'week'];

function useHasOpeningHours(venueId: string) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const hours = useQueries({
    queries: departments.map((department) => openingHoursQuery({ venueId, departmentId: department.id })),
  });
  if (hours.some(({ data }) => !data)) {
    return undefined;
  }
  return hours.some(({ data }) => data?.days.some(({ periods }) => periods.length > 0));
}

function useHasPublishedWeek(venueId: string) {
  const { data, isFetchedAfterMount } = useQuery(publishedWeekQuery(venueId));
  if (data?.hasPublishedWeek) {
    return true;
  }
  return isFetchedAfterMount ? data?.hasPublishedWeek : undefined;
}

function useStepsDone(venueId: string) {
  const hours = useHasOpeningHours(venueId);
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const { data: staff } = useQuery(hasStaffQuery(venueId));
  const week = useHasPublishedWeek(venueId);

  if (hours === undefined || staff === undefined || week === undefined) {
    return undefined;
  }
  return { hours, roles: roles.length > 0, staff, week };
}

function useStepDialog() {
  const [dialog, setDialog] = useState<{ step: FirstStepKey; isOpen: boolean }>({ step: 'hours', isOpen: false });
  const opener = useRef<HTMLElement>(null);

  return {
    ...dialog,
    open: (step: FirstStepKey, event: MouseEvent<HTMLElement>) => {
      opener.current = event.currentTarget;
      setDialog({ step, isOpen: true });
    },
    changeOpen: (isOpen: boolean) => setDialog((shown) => ({ ...shown, isOpen })),
    returnFocus: (event: Event) => {
      event.preventDefault();
      opener.current?.focus();
    },
  };
}

export function useFirstSteps(venueId: string) {
  const done = useStepsDone(venueId);
  const dialog = useStepDialog();

  if (!done) {
    return { steps: undefined, dialog };
  }
  const steps = STEP_ORDER.map((key) => ({ key, isDone: done[key] }));
  const isFinished = steps.every(({ isDone }) => isDone) && !dialog.isOpen;
  return { steps: isFinished ? undefined : steps, dialog };
}
