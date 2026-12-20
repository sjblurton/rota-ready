import type { RestWarning, StaffMember, StaffMemberWeekHours } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import { rotaRowNameId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { RemoveFromRotaButton } from '../../remove-from-rota-button/remove-from-rota-button';
import { WeeklyRestBadge } from '../../weekly-rest-badge/weekly-rest-badge';
import { weeklyRestWarningsOf } from '../../weekly-rest-warnings-of/weekly-rest-warnings-of';
import { PhoneHours } from '../phone-hours/phone-hours';

interface PhoneStaffHeadingProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  hours: StaffMemberWeekHours | undefined;
  restWarnings: RestWarning[];
  removed: boolean;
  canRemove: boolean;
}

export function PhoneStaffHeading({
  rotaRef,
  staffMember,
  hours,
  restWarnings,
  removed,
  canRemove,
}: PhoneStaffHeadingProps) {
  const { t } = useTranslation();
  return (
    <th scope="rowgroup" colSpan={7} className="px-1 pt-3 pb-1 text-left font-normal whitespace-normal">
      <span className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
        <span
          id={rotaRowNameId(staffMember.id)}
          tabIndex={-1}
          className={
            removed
              ? 'min-w-0 font-semibold wrap-anywhere text-muted-foreground line-through'
              : 'min-w-0 font-semibold wrap-anywhere'
          }
        >
          {staffMember.name}
        </span>
        <PhoneHours hours={hours} />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {weeklyRestWarningsOf(restWarnings, staffMember.id).map((warning) => (
          <WeeklyRestBadge key={warning.rule} longestRestMinutes={warning.longestRestMinutes} />
        ))}
        {removed && <Badge variant="secondary">{t('rota.removeRow.removedFromRota')}</Badge>}
        {canRemove && <RemoveFromRotaButton rotaRef={rotaRef} staffMember={staffMember} layout="phone" />}
      </span>
    </th>
  );
}
