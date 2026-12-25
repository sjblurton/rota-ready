import type { ShownDay } from '@/features/rota/components/day-sheet-frame/day-sheet-frame';
import { DaySheetDayButtons } from '@/features/rota/components/day-sheet-day-buttons/day-sheet-day-buttons';
import { DaySheetHeader } from '@/features/rota/components/day-sheet-header/day-sheet-header';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useRotaGridData } from '../../use-rota-grid-data/use-rota-grid-data';
import { DaySheetBody } from '../day-sheet-body/day-sheet-body';
import { useDayPeople } from '../use-day-people/use-day-people';

interface DayContentProps {
  rotaRef: RotaRef;
  today: string;
  shownDay: ShownDay;
}

export function DayContent({ rotaRef, today, shownDay: { date, onDateChange, workingHeadingRef } }: DayContentProps) {
  const { days, specialDays } = useRotaGridData({ rotaRef, today });
  const { working } = useDayPeople({ rotaRef, today, date });

  return (
    <>
      <DaySheetHeader
        date={date}
        day={days.find((each) => each.date === date)}
        specialDay={specialDays.find((each) => each.date === date)}
        workingCount={working.length}
      />
      <DaySheetBody rotaRef={rotaRef} today={today} date={date} headingRef={workingHeadingRef} />
      <DaySheetDayButtons days={days} date={date} onDateChange={onDateChange} />
    </>
  );
}
