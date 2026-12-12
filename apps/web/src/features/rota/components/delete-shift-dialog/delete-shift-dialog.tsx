import type { MouseEvent } from 'react';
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
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { useDeleteShift } from '@/features/rota/queries/delete-shift-mutation/delete-shift-mutation';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export type ShiftSummary = {
  name: string | undefined;
  day: string;
  times: string;
};

interface DeleteShiftDialogProps {
  rotaRef: RotaRef;
  shiftId: string;
  summary: ShiftSummary;
}

export function DeleteShiftDialog({ rotaRef, shiftId, summary }: DeleteShiftDialogProps) {
  const { t } = useTranslation();
  const remove = useDeleteShift(rotaRef, shiftId);

  function confirm(event: MouseEvent) {
    event.preventDefault();
    remove.mutate();
  }

  return (
    <AlertDialog>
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
    </AlertDialog>
  );
}
