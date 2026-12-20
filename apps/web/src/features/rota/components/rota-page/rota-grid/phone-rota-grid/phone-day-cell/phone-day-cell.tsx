import { useState } from 'react';
import type { Shift, StaffMember } from '@rota-ready/shared';
import { cn } from '@/shadcn/lib/utils';
import { rotaDayCellClassName, type RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftDialog } from '../../add-shift-dialog/add-shift-dialog';
import { EditShiftDialog } from '../../edit-shift-dialog/edit-shift-dialog';
import type { ShiftInCell } from '../../shift-layout/shift-layout';
import { unavailableDayCellClassName, type UnavailableDay } from '../../unavailable-on-rota/unavailable-on-rota';
import { PhoneRemovedShift } from '../phone-removed-shift/phone-removed-shift';

type RemovedShift = Pick<Shift, 'id' | 'staffMemberId' | 'startsAt' | 'endsAt' | 'untilClose'>;

interface PhoneDayCellProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  day: RotaDay;
  shifts: ShiftInCell[];
  removedShifts: ShiftInCell<RemovedShift>[];
  unavailable: UnavailableDay | null;
  canAdd: boolean;
  onAddAnother: (saved: Shift) => void;
}

export function PhoneDayCell({
  rotaRef,
  staffMember,
  day,
  shifts,
  removedShifts,
  unavailable,
  canAdd,
  onAddAnother,
}: PhoneDayCellProps) {
  const [adding, setAdding] = useState(false);
  const unavailableToShow = shifts.length === 0 ? unavailable : null;
  return (
    <td className={cn('p-px align-top', rotaDayCellClassName(day, unavailableDayCellClassName(unavailableToShow)))}>
      <div className="flex flex-col gap-px">
        {shifts.map(({ shift, times }) => (
          <EditShiftDialog
            key={shift.id}
            rotaRef={rotaRef}
            shift={shift}
            times={times}
            layout="phone"
            onAddAnother={onAddAnother}
          />
        ))}
        {removedShifts.map(({ shift, times }) => (
          <PhoneRemovedShift key={shift.id} times={times} />
        ))}
        {(shifts.length === 0 || adding) && canAdd && (
          <AddShiftDialog
            rotaRef={rotaRef}
            staffMember={staffMember}
            day={day.date}
            phone={{ unavailable, open: adding, onOpenChange: setAdding, triggerHidden: shifts.length > 0 }}
          />
        )}
      </div>
    </td>
  );
}
