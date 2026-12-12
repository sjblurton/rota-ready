import type { DayShiftNeed } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { rolesQuery } from '@/features/staff-members/queries/role-queries/role-queries';

export function useShiftNeedText({ venueId }: DepartmentRef, { roleId, startTime, endTime, headcount }: DayShiftNeed) {
  const { t } = useTranslation();
  const { data: roles } = useSuspenseQuery(rolesQuery(venueId));
  const notChosen = t('shiftNeeds.card.notChosen');
  return {
    roleName: roles.find((role) => role.id === roleId)?.name ?? '',
    times: t('shiftNeeds.card.times', {
      startTime: startTime === null ? t('shiftNeeds.card.open') : startTime || notChosen,
      endTime: endTime === null ? t('shiftNeeds.card.close') : endTime || notChosen,
    }),
    headcount: t('shiftNeeds.card.headcount', { count: headcount }),
  };
}
