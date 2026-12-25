import { localDateOf, type RotaView } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { DayHeadButton } from '@/features/rota/components/day-head-button/day-head-button';
import { DaySheetTrigger } from '@/features/rota/components/day-sheet-trigger/day-sheet-trigger';
import { PhoneDayHeadLabel } from '@/features/rota/components/phone-day-head-label/phone-day-head-label';
import { PhoneGridTable, type PhoneGridRow } from '@/features/rota/components/phone-grid-table/phone-grid-table';
import { tintOf, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { ViewerPhoneShift } from './viewer-phone-shift/viewer-phone-shift';

interface ViewerPhoneGridProps {
  rota: RotaView;
  days: RotaDay[];
  timeZone: string;
}

export function ViewerPhoneGrid({ rota, days, timeZone }: ViewerPhoneGridProps) {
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
      tint: tintOf(day),
      content: (
        <div className="flex h-full flex-col gap-[3px]">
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
  return (
    <PhoneGridTable
      days={days}
      rows={rows}
      renderDayHead={(day) => (
        <DaySheetTrigger date={day.date}>
          <DayHeadButton>
            <PhoneDayHeadLabel day={day} />
          </DayHeadButton>
        </DaySheetTrigger>
      )}
    />
  );
}
