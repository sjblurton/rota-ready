import { localDateOf, unavailableClashesOf, type Shift } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { cn } from '@/shadcn/lib/utils';
import { TableCell } from '@/shadcn/components/ui/table';
import { rotaDayCellClassName, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { UnavailableDayCue } from './unavailable-day-cue/unavailable-day-cue';

const looks = {
  allDay: { tint: 'day-unavailable', split: null, tone: 'marked' },
  partSplit: { tint: null, split: 'day-unavailable-split', tone: 'marked' },
  partWithClash: { tint: 'day-unavailable-part', split: null, tone: 'marked' },
  partQuiet: { tint: null, split: null, tone: 'quiet' },
} as const;

type ShiftTimes = Pick<Shift, 'startsAt' | 'endsAt'>;

type LookOfArguments = {
  day: RotaDay;
  unavailable: UnavailableDay;
  hasShift: boolean;
  staffMemberShifts: ShiftTimes[];
  timeZone: string;
};

function lookOf({ day, unavailable, hasShift, staffMemberShifts, timeZone }: LookOfArguments): keyof typeof looks {
  if (unavailable.allDay) {
    return 'allDay';
  }
  const reaching = staffMemberShifts.filter(({ startsAt, endsAt }) =>
    unavailableClashesOf({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) }, unavailable, timeZone).some(
      ({ date }) => date === day.date,
    ),
  );
  if (reaching.some(({ startsAt }) => localDateOf(new Date(startsAt), timeZone) === day.date)) {
    return 'partWithClash';
  }
  if (reaching.length > 0) {
    return 'partSplit';
  }
  return hasShift || day.isClosed ? 'partQuiet' : 'partSplit';
}

type ComputerDayCellProps = {
  venueId: string;
  day: RotaDay;
  unavailable: UnavailableDay | null;
  hasShift: boolean;
  staffMemberShifts: ShiftTimes[];
  timeZone: string;
  children: ReactNode;
};

export function ComputerDayCell({
  venueId,
  day,
  unavailable,
  hasShift,
  staffMemberShifts,
  timeZone,
  children,
}: ComputerDayCellProps) {
  const look = unavailable ? looks[lookOf({ day, unavailable, hasShift, staffMemberShifts, timeZone })] : null;
  return (
    <TableCell
      className={cn(
        'h-full px-1 align-top whitespace-normal xl:px-2',
        rotaDayCellClassName(day, look?.tint ?? null),
        look?.split,
      )}
    >
      <div className="flex h-full flex-col items-start gap-1">
        {unavailable && look && <UnavailableDayCue venueId={venueId} unavailable={unavailable} tone={look.tone} />}
        {children}
      </div>
    </TableCell>
  );
}
