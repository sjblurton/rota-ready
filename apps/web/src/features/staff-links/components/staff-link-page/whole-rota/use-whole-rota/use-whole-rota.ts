import { formatWeekRange, rotaStatus, type StaffLinkRota, type StaffLinkRotaRef } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { rotaDaysOf } from '@/features/rota/components/rota-days/rota-days';
import {
  staffLinkPageQuery,
  staffLinkRotaQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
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

export function useWholeRota(token: string, rotaRef: StaffLinkRotaRef) {
  const { t } = useTranslation();
  const {
    data: { today, timeZone, showsDepartments, app },
  } = useSuspenseQuery(staffLinkPageQuery(token));
  const { data: rota } = useSuspenseQuery(staffLinkRotaQuery(token, rotaRef));
  const backToShifts = useBackToShifts();

  const range = t('rota.phone.weekRange', formatWeekRange(rotaRef.weekStart, { today }));
  const days = rotaDaysOf({
    weekStart: rotaRef.weekStart,
    today,
    closedDates: rota.closedDates,
    bankHolidays: rota.bankHolidays,
  });

  return { rota, view: viewOf(rota), range, days, timeZone, showsDepartments, ownId: app.id, backToShifts };
}
