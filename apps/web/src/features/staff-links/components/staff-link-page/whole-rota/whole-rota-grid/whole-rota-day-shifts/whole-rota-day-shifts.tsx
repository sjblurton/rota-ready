import type { StaffLinkRotaShift } from '@rota-ready/shared';
import { RotaShiftBox } from './rota-shift-box/rota-shift-box';

interface WholeRotaDayShiftsProps {
  shifts: StaffLinkRotaShift[];
  timeZone: string;
  isOwn: boolean;
}

export function WholeRotaDayShifts({ shifts, timeZone, isOwn }: WholeRotaDayShiftsProps) {
  return (
    <div className="flex h-full min-h-13 flex-col gap-1">
      {shifts.map((shift) => (
        <RotaShiftBox key={shift.id} shift={shift} timeZone={timeZone} isOwn={isOwn} />
      ))}
    </div>
  );
}
