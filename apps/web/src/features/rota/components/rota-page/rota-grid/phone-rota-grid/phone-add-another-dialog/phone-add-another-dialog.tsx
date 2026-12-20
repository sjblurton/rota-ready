import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftFormDialog } from '../../add-shift-form-dialog/add-shift-form-dialog';

export type AnotherShiftTarget = { staffMemberId: string; day: string };

interface PhoneAddAnotherDialogProps {
  rotaRef: RotaRef;
  target: AnotherShiftTarget | null;
  onClose: () => void;
}

export function PhoneAddAnotherDialog({ rotaRef, target, onClose }: PhoneAddAnotherDialogProps) {
  const { staffMembers } = useRotaWeek(rotaRef);
  const staffMember = staffMembers.find(({ id }) => id === target?.staffMemberId);
  if (!target || !staffMember) {
    return null;
  }
  return (
    <AddShiftFormDialog
      rotaRef={rotaRef}
      staffMember={staffMember}
      day={target.day}
      open
      phone
      onOpenChange={(open) => !open && onClose()}
    />
  );
}
