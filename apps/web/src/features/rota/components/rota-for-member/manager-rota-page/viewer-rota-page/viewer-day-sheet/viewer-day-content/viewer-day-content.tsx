import type { RotaView } from '@rota-ready/shared';
import type { ShownDay } from '@/features/rota/components/day-sheet-frame/day-sheet-frame';
import { DaySheetDayButtons } from '@/features/rota/components/day-sheet-day-buttons/day-sheet-day-buttons';
import { DaySheetHeader } from '@/features/rota/components/day-sheet-header/day-sheet-header';
import { DayWorkingSection } from '@/features/rota/components/day-working-section/day-working-section';
import { PanelBody } from '@/features/rota/components/panel-body/panel-body';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { viewerWorkingOnDay } from './viewer-working-on-day/viewer-working-on-day';
import { ViewerWorkingRow } from './viewer-working-row/viewer-working-row';

interface ViewerDayContentProps {
  rota: RotaView;
  days: RotaDay[];
  timeZone: string;
  shownDay: ShownDay;
}

export function ViewerDayContent({
  rota,
  days,
  timeZone,
  shownDay: { date, onDateChange, workingHeadingRef },
}: ViewerDayContentProps) {
  const { times } = useShiftTimesFormat(timeZone);
  const working = viewerWorkingOnDay({ rota, date, timeZone, formatTimes: times });

  return (
    <>
      <DaySheetHeader
        date={date}
        day={days.find((each) => each.date === date)}
        specialDay={rota.specialDays?.find((each) => each.date === date)}
        workingCount={working.length}
      />
      <PanelBody>
        <DayWorkingSection headingRef={workingHeadingRef} isNobodyWorking={working.length === 0}>
          {working.map((person) => (
            <ViewerWorkingRow key={person.staffMember.id} person={person} />
          ))}
        </DayWorkingSection>
      </PanelBody>
      <DaySheetDayButtons days={days} date={date} onDateChange={onDateChange} />
    </>
  );
}
