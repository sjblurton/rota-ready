import { UserCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { workingRanges } from '@/features/rota/components/rota-page/rota-grid/taken-times/taken-times';
import { useDayOfStaffMember } from '@/features/rota/components/rota-page/rota-grid/use-day-of-staff-member/use-day-of-staff-member';

type TakenTimesNoteProps = { rotaRef: RotaRef; ignoredShiftId: string | undefined };

export function TakenTimesNote({ rotaRef, ignoredShiftId }: TakenTimesNoteProps) {
  const { t } = useTranslation();
  const day = useDayOfStaffMember({ rotaRef, ignoredShiftId });
  if (!day) {
    return null;
  }
  const working = workingRanges(day);
  if (working.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-col gap-1 text-sm">
      {working.map((range) => (
        <li key={`${range.from}-${range.to}`} className="flex items-start gap-2 text-muted-foreground">
          <UserCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t('rota.shift.alreadyWorking', { from: range.from, to: range.to })}
        </li>
      ))}
    </ul>
  );
}
