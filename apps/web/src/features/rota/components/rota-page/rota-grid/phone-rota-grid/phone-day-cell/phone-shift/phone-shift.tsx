import type { Shift } from '@rota-ready/shared';
import { useState } from 'react';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { EditShiftDialog } from '../../../edit-shift-dialog/edit-shift-dialog';

interface PhoneShiftProps {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
  onAddAnother: (saved: Shift) => void;
}

export function PhoneShift({ rotaRef, shift, times, onAddAnother }: PhoneShiftProps) {
  const [open, setOpen] = useState(false);
  return (
    <EditShiftDialog
      rotaRef={rotaRef}
      shift={shift}
      times={times}
      layout="phone"
      open={open}
      onOpenChange={setOpen}
      onAddAnother={onAddAnother}
    />
  );
}
