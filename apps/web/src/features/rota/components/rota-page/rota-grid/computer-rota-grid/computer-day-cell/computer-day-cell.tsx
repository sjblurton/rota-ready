import { unavailableClashesOf, type Shift } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { cn } from '@/shadcn/lib/utils';
import { TableCell } from '@/shadcn/components/ui/table';
import { rotaDayCellClassName, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { UnavailableDay } from '@/features/rota/components/rota-page/rota-grid/unavailable-on-rota/unavailable-on-rota';
import { UnavailableDayCue } from './unavailable-day-cue/unavailable-day-cue';

const looks = {
  allDay: { tint: 'day-unavailable', split: null, tone: 'marked' },
  partWithNoShift: {
    tint: null,
    split: 'bg-linear-to-br from-unavailable from-50% to-transparent to-50%',
    tone: 'marked',
  },
  partWithClash: { tint: 'day-unavailable-part', split: null, tone: 'marked' },
  partUnmarked: { tint: null, split: null, tone: 'quiet' },
} as const;

type ShiftTimes = Pick<Shift, 'startsAt' | 'endsAt'>;

type LookOfArguments = {
  day: RotaDay;
  unavailable: UnavailableDay;
  shifts: ShiftTimes[];
  timeZone: string;
};

function lookOf({ day, unavailable, shifts, timeZone }: LookOfArguments): keyof typeof looks {
  if (unavailable.allDay) {
    return 'allDay';
  }
  if (shifts.length === 0) {
    return day.isClosed ? 'partUnmarked' : 'partWithNoShift';
  }
  const hasClash = shifts.some(({ startsAt, endsAt }) =>
    unavailableClashesOf({ startsAt: new Date(startsAt), endsAt: new Date(endsAt) }, unavailable, timeZone).some(
      ({ date }) => date === day.date,
    ),
  );
  return hasClash ? 'partWithClash' : 'partUnmarked';
}

type ComputerDayCellProps = {
  venueId: string;
  day: RotaDay;
  unavailable: UnavailableDay | null;
  shifts: ShiftTimes[];
  timeZone: string;
  children: ReactNode;
};

export function ComputerDayCell({ venueId, day, unavailable, shifts, timeZone, children }: ComputerDayCellProps) {
  const look = unavailable ? looks[lookOf({ day, unavailable, shifts, timeZone })] : null;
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
