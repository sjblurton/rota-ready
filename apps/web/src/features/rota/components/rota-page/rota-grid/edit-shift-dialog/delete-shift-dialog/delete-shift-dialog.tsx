import type { Shift } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { ShiftChangedDialog } from '../shift-changed-dialog/shift-changed-dialog';
import { useShiftConflict } from '../use-shift-conflict/use-shift-conflict';
import { useDeleteShift } from './delete-shift-mutation/delete-shift-mutation';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export type ShiftSummary = {
  name: string | undefined;
  day: string;
  times: string;
};

interface DeleteShiftDialogProps {
  rotaRef: RotaRef;
  shift: Shift;
  summary: ShiftSummary;
  isOpen: () => boolean;
  isDisabled: boolean;
  onDone: () => void;
}

export function DeleteShiftDialog({ rotaRef, shift, summary, isOpen, isDisabled, onDone }: DeleteShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { conflict, onRefused, showTheirs } = useShiftConflict({ rotaRef, shift, isOpen, onDone });
  const remove = useDeleteShift({
    rotaRef,
    shift,
    onRefusedAsChanged: (error) => onRefused(error).finally(() => setOpen(false)),
  });

  return (
    <>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button type="button" variant="destructive" className="lg:mr-auto" disabled={isDisabled}>
            {t('rota.deleteShift.button')}
          </Button>
        }
        title={t('rota.deleteShift.title')}
        description={t('rota.deleteShift.description', summary)}
        cancelLabel={t('rota.deleteShift.cancel')}
        confirmLabel={t('rota.deleteShift.confirm')}
        isDestructive
        isConfirmDisabled={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
      {conflict && <ShiftChangedDialog rotaRef={rotaRef} conflict={conflict} action="delete" onOk={showTheirs} />}
    </>
  );
}
