import { shiftFormValues, type Shift } from '@rota-ready/shared';
import { useState } from 'react';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export type AnotherShiftTarget = { staffMemberId: string; day: string };

export function useAddAnotherShift(rotaRef: RotaRef) {
  const [opened, setOpened] = useState<{ target: AnotherShiftTarget; rotaKey: string } | null>(null);
  const { timeZone } = useRotaWeek(rotaRef);
  const rotaKey = `${rotaRef.departmentId}-${rotaRef.weekStart}`;
  if (opened && opened.rotaKey !== rotaKey) {
    setOpened(null);
  }

  function addAnotherAfter(saved: Shift) {
    setOpened({
      rotaKey,
      target: { staffMemberId: saved.staffMemberId, day: shiftFormValues({ shift: saved, timeZone }).date },
    });
  }

  function closeAnother() {
    setOpened(null);
  }

  return { another: opened?.target ?? null, addAnotherAfter, closeAnother };
}
