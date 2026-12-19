import { Dialog } from '@/shadcn/components/ui/dialog';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddShiftDialogContent } from '../../add-shift-dialog-content/add-shift-dialog-content';

export type AnotherShiftTarget = { staffMemberId: string; day: string };

interface PhoneAddAnotherDialogProps {
  rotaRef: RotaRef;
  target: AnotherShiftTarget | null;
  onClose: () => void;
}

export function PhoneAddAnotherDialog({ rotaRef, target, onClose }: PhoneAddAnotherDialogProps) {
  const { staffMembers } = useRotaWeek(rotaRef);
  const staffMember = staffMembers.find(({ id }) => id === target?.staffMemberId);
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      {target && staffMember && (
        <AddShiftDialogContent rotaRef={rotaRef} staffMember={staffMember} day={target.day} onDone={onClose} />
      )}
    </Dialog>
  );
}
