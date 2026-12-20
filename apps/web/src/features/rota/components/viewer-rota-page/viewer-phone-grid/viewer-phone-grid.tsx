import { localDateOf, type RotaView } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { PhoneGridTable, type PhoneGridRow } from '@/features/rota/components/phone-grid-table/phone-grid-table';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { ViewerPhoneShift } from './viewer-phone-shift/viewer-phone-shift';

interface ViewerPhoneGridProps {
  rotaRef: RotaRef;
  rota: RotaView;
  days: RotaDay[];
  timeZone: string;
}

export function ViewerPhoneGrid({ rotaRef, rota, days, timeZone }: ViewerPhoneGridProps) {
  const { t } = useTranslation();
  if (rota.staff.length === 0) {
    return <p>{t('rota.viewer.nothingThisWeek')}</p>;
  }

  const rows = rota.staff.map((staffMember): PhoneGridRow => ({
    staffMember,
    isRemoved: false,
    hours: null,
    badges: null,
    cell: (day) => ({
      unavailableTint: null,
      content: (
        <div className="flex flex-col gap-px">
          {rota.shifts
            .filter(
              (shift) =>
                shift.staffMemberId === staffMember.id && localDateOf(new Date(shift.startsAt), timeZone) === day.date,
            )
            .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
            .map((shift) => (
              <ViewerPhoneShift key={shift.id} shift={shift} staffMemberName={staffMember.name} timeZone={timeZone} />
            ))}
        </div>
      ),
    }),
  }));
  return <PhoneGridTable rotaRef={rotaRef} days={days} rows={rows} />;
}
