import { formatWeekRange, rotaStatus, type StaffLinkRota } from '@rota-ready/shared';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import {
  staffLinkPageQuery,
  staffLinkRotaQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import type { WholeRotaSearch } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';
import { shownRotaOf } from '@/features/staff-links/utils/shown-rota/shown-rota';
import { useBackToShifts } from './use-back-to-shifts/use-back-to-shifts';
import { weekBeside } from './week-beside/week-beside';

export const wholeRotaView = {
  loading: 'loading',
  notPublished: 'notPublished',
  nobody: 'nobody',
  grid: 'grid',
} as const;

function viewOf(rota: StaffLinkRota | undefined) {
  if (!rota) {
    return wholeRotaView.loading;
  }
  const { status, shifts } = rota;
  if (status !== rotaStatus.published) {
    return wholeRotaView.notPublished;
  }
  if (shifts.length === 0) {
    return wholeRotaView.nobody;
  }
  return wholeRotaView.grid;
}

function useChooseRota(thisWeekStart: string) {
  const navigate = useNavigate();

  function choose(change: (previous: WholeRotaSearch) => WholeRotaSearch) {
    void navigate({
      to: '.',
      search: (previous) => ({ ...previous, ...change(previous) }),
      replace: true,
      resetScroll: false,
    });
  }

  return {
    moveWeeks: (weeks: number) =>
      choose(({ week }) => ({ week: weekBeside({ chosenWeek: week, thisWeekStart, weeks }) })),
    showDepartment: (department: string) => choose(() => ({ department })),
  };
}

function useShownRota(token: string, search: WholeRotaSearch) {
  const { data: page } = useSuspenseQuery(staffLinkPageQuery(token));
  const { wholeRota } = page;
  if (!wholeRota) {
    throw new Error('This Staff Link offers no whole Rota');
  }
  const shown = shownRotaOf(wholeRota, search);
  const { data: rota } = useQuery({
    ...staffLinkRotaQuery(token, { departmentId: shown.departmentId, weekStart: shown.weekStart }),
    throwOnError: (_error, query) => query.state.data === undefined,
  });
  return { page, wholeRota, shown, rota };
}

export function useWholeRota(token: string, search: WholeRotaSearch) {
  const { t } = useTranslation();
  const { page, wholeRota, shown, rota } = useShownRota(token, search);
  const { today, timeZone, showsDepartments, app } = page;
  const { departmentId, departmentName, weekStart } = shown;
  const { moveWeeks, showDepartment } = useChooseRota(wholeRota.weekStart);
  const backToShifts = useBackToShifts();

  const range = t('rota.phone.weekRange', formatWeekRange(weekStart, { today }));
  const days = rotaDaysOf({
    weekStart,
    today,
    closedDates: rota?.closedDates ?? [],
    bankHolidays: rota?.bankHolidays ?? [],
  });

  const isThisWeek = weekStart === wholeRota.weekStart;

  return {
    rota,
    view: viewOf(rota),
    range,
    days,
    timeZone,
    showsDepartments,
    ownId: app.id,
    backToShifts,
    departments: wholeRota.departments,
    departmentId,
    departmentName,
    showPreviousWeek: isThisWeek ? undefined : () => moveWeeks(-1),
    showNextWeek: () => moveWeeks(1),
    showDepartment,
  };
}
