import type { StaffMember } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useHoursDuration } from '../../../hours-duration/hours-duration';

type PanelSummaryProps = { rotaRef: RotaRef; staffMember: StaffMember };

export function PanelSummary({ rotaRef, staffMember }: PanelSummaryProps) {
  const { t } = useTranslation();
  const duration = useHoursDuration();
  const { hours } = useRotaWeek(rotaRef);
  const theirs = hours.find(({ staffMemberId }) => staffMemberId === staffMember.id);
  const role = staffMember.usualRole.name;
  if (!theirs) {
    return t('rota.staffPanel.summary.roleOnly', { role });
  }
  const { workedMinutes, targetMinutes, maximumMinutes } = theirs;
  const worked = duration(workedMinutes);
  if (targetMinutes !== null && maximumMinutes !== null) {
    return t('rota.staffPanel.summary.targetAndMaximum', {
      role,
      worked,
      target: duration(targetMinutes),
      maximum: duration(maximumMinutes),
    });
  }
  if (targetMinutes !== null) {
    return t('rota.staffPanel.summary.targetOnly', { role, worked, target: duration(targetMinutes) });
  }
  if (maximumMinutes !== null) {
    return t('rota.staffPanel.summary.maximumOnly', { role, worked, maximum: duration(maximumMinutes) });
  }
  return t('rota.staffPanel.summary.noLimits', { role, worked });
}
