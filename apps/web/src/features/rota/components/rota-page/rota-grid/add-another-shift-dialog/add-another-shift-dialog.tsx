import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftFormDialog } from '../add-shift-form-dialog/add-shift-form-dialog';
import type { AnotherShiftTarget } from '../use-add-another-shift/use-add-another-shift';

interface AddAnotherShiftDialogProps {
  rotaRef: RotaRef;
  target: AnotherShiftTarget | null;
  onClose: () => void;
  onCloseAutoFocus?: (event: Event) => void;
}

export function AddAnotherShiftDialog({ rotaRef, target, onClose, onCloseAutoFocus }: AddAnotherShiftDialogProps) {
  const { knownStaffMembers: staffMembers } = useRotaWeek(rotaRef);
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
      onOpenChange={(open) => !open && onClose()}
      {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
    />
  );
}
