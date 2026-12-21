import type { Shift } from '@rota-ready/shared';
import { useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';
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
  onDone: () => void;
}

export function DeleteShiftDialog({ rotaRef, shift, summary, onDone }: DeleteShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { conflict, onOutOfDate, onGone, keepTheirs, clear } = useShiftConflict({ rotaRef, shift, onDone });
  const remove = useDeleteShift({
    rotaRef,
    shift,
    onOutOfDate: () => {
      setOpen(false);
      onOutOfDate();
    },
    onGone,
  });

  function confirm(event: MouseEvent) {
    event.preventDefault();
    remove.mutate({});
  }

  function deleteAnyway() {
    clear();
    remove.mutate({ saveOverChanges: true });
  }

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button type="button" variant="destructive" className="sm:mr-auto">
          {t('rota.deleteShift.button')}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('rota.deleteShift.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('rota.deleteShift.description', summary)}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('rota.deleteShift.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={remove.isPending} onClick={confirm}>
            {t('rota.deleteShift.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
      {conflict && (
        <ShiftChangedDialog
          rotaRef={rotaRef}
          conflict={conflict}
          action="delete"
          onKeepTheirs={keepTheirs}
          onSaveMine={deleteAnyway}
        />
      )}
    </AlertDialog>
  );
}
