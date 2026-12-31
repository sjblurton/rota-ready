import { addDays, formatWeekRange, rotaStatus, type StaffLinkPage, type StaffLinkRota } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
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

export const wholeRotaView = {
  notPublished: 'notPublished',
  nobody: 'nobody',
  grid: 'grid',
} as const;

function viewOf({ status, shifts }: StaffLinkRota) {
  if (status !== rotaStatus.published) {
    return wholeRotaView.notPublished;
  }
  if (shifts.length === 0) {
    return wholeRotaView.nobody;
  }
  return wholeRotaView.grid;
}

function useChooseRota() {
  const navigate = useNavigate();

  return function chooseRota(choice: Pick<WholeRotaSearch, 'week' | 'department'>) {
    void navigate({
      to: '.',
      search: (previous) => ({ ...previous, ...choice }),
      replace: true,
      resetScroll: false,
    });
  };
}

type UseWholeRotaArguments = {
  token: string;
  wholeRota: NonNullable<StaffLinkPage['wholeRota']>;
  search: WholeRotaSearch;
};

export function useWholeRota({ token, wholeRota, search }: UseWholeRotaArguments) {
  const { t } = useTranslation();
  const {
    data: { today, timeZone, showsDepartments, app },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const { departmentId, departmentName, weekStart } = shownRotaOf(wholeRota, search);
  const { data: rota } = useSuspenseQuery(staffLinkRotaQuery(token, { departmentId, weekStart }));
  const chooseRota = useChooseRota();
  const backToShifts = useBackToShifts();

  const range = t('rota.phone.weekRange', formatWeekRange(weekStart, { today }));
  const days = rotaDaysOf({
    weekStart,
    today,
    closedDates: rota.closedDates,
    bankHolidays: rota.bankHolidays,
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
    departmentId,
    departmentName,
    showPreviousWeek: isThisWeek ? undefined : () => chooseRota({ week: addDays(weekStart, -7) }),
    showNextWeek: () => chooseRota({ week: addDays(weekStart, 7) }),
    showDepartment: (department: string) => chooseRota({ department }),
  };
}
