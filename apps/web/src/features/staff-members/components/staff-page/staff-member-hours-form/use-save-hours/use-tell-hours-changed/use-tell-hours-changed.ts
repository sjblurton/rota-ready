import type { StaffMemberHours } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';

type TellHoursChangedArguments = { seen: StaffMemberHours; now: StaffMemberHours; onOk: () => void };

const hoursFields = [
  { field: 'targetHours', label: 'staff.hours.changed.target' },
  { field: 'maximumHours', label: 'staff.hours.changed.maximum' },
] as const;

export function useTellHoursChanged(staffMemberId: string) {
  const { t } = useTranslation();

  return ({ seen, now, onOk }: TellHoursChangedArguments) => {
    const shown = (hours: number | null) => (hours === null ? t('staff.hours.changed.none') : String(hours));
    const changes = hoursFields
      .filter(({ field }) => seen[field] !== now[field])
      .map(({ field, label }) =>
        t('staff.hours.changed.line', { field: t(label), now: shown(now[field]), was: shown(seen[field]) }),
      );

    askToConfirm({
      actionKey: `hours-changed:${staffMemberId}`,
      title: t('staff.hours.changed.title'),
      consequence: t('staff.hours.changed.description'),
      lines: changes.length === 0 ? [t('staff.hours.changed.nothingShown')] : changes,
      confirmLabel: t('staff.hours.changed.ok'),
      kind: 'notice',
      onOk,
    });
  };
}
