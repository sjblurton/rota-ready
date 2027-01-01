import { useState } from 'react';
import type { Shift, StaffMember } from '@rota-ready/shared';
import type { RotaDay } from '@/features/rota/components/rota-days/rota-days';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { shiftButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useRotaFocusTargets } from '@/features/rota/components/rota-page/use-rota-focus-targets/use-rota-focus-targets';
import { AddShiftDialog } from '../../add-shift-dialog/add-shift-dialog';
import type { ShiftInCell } from '../../shift-layout/shift-layout';
import type { UnavailableDay } from '../../unavailable-on-rota/unavailable-on-rota';
import { EditShiftDialog } from '../../edit-shift-dialog/edit-shift-dialog';
import { PhoneShiftCard } from './phone-shift-card/phone-shift-card';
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
  const focusTargets = useRotaFocusTargets();
  return (
    <div className="flex h-full flex-col gap-1">
      {shifts.map(({ shift, times }) => (
        <EditShiftDialog key={shift.id} rotaRef={rotaRef} shift={shift} times={times} onAddAnother={onAddAnother}>
          <PhoneShiftCard
            ref={focusTargets.register(shiftButtonId(shift.id))}
            rotaRef={rotaRef}
            shift={shift}
            times={times}
          />
        </EditShiftDialog>
      ))}
      {removedShifts.map(({ shift, times }) => (
        <PhoneRemovedShift key={shift.id} rotaRef={rotaRef} shift={shift} times={times} />
      ))}
      {(shifts.length === 0 || adding) && canAdd && (
        <AddShiftDialog
          rotaRef={rotaRef}
          staffMember={staffMember}
          day={day.date}
          phone={{ rotaDay: day, unavailable, open: adding, onOpenChange: setAdding, triggerHidden: shifts.length > 0 }}
        />
      )}
    </div>
  );
}
