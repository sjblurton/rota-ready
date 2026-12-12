import type { ClashingShift } from '@rota-ready/shared';
import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ClashingShiftLink } from './clashing-shift-link/clashing-shift-link';

interface UnavailableClashListProps {
  venueId: string;
  staffMemberName: string;
  clashingShifts: ClashingShift[] | undefined;
}

export function UnavailableClashList({ venueId, staffMemberName, clashingShifts = [] }: UnavailableClashListProps) {
  const { t } = useTranslation();

  return (
    <div role="status">
      {clashingShifts.length > 0 && (
        <div className="flex flex-col gap-1 rounded-md border border-warning-border bg-warning px-3 py-2 text-sm text-warning-foreground">
          <div className="flex items-start gap-2 font-medium">
            <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {t('unavailableClash.heading', { name: staffMemberName, count: clashingShifts.length })}
          </div>
          <ul className="flex flex-col gap-1 pl-6">
            {clashingShifts.map((shift) => (
              <ClashingShiftLink key={shift.id} venueId={venueId} shift={shift} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
