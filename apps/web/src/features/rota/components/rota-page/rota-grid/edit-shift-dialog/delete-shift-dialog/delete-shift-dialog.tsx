import { apiErrorCode, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { hasErrorCode } from '@/lib/api/api';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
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
  keepTyping: ((theirs: Shift) => void) | undefined;
}

async function throwUnlessDealtWith(refusal: Promise<boolean>, error: unknown) {
  if (!(await refusal)) {
    throw error;
  }
}

export function DeleteShiftDialog(props: DeleteShiftDialogProps) {
  const { rotaRef, shift, summary, isOpen, isDisabled, onDone, keepTyping } = props;
  const { t } = useTranslation();
  const { onRefused } = useShiftConflict({ rotaRef, shift, action: 'delete', isOpen, onDone, keepTyping });
  const remove = useDeleteShift({ rotaRef, shift });

  async function deleteShift() {
    return remove.mutateAsync().catch((error: unknown) => {
      if (hasErrorCode(error, apiErrorCode.shift_out_of_date) || hasErrorCode(error, apiErrorCode.not_found)) {
        return throwUnlessDealtWith(onRefused(error), error);
      }
      throw error;
    });
  }

  function ask() {
    askToConfirm({
      actionKey: `delete-shift:${shift.id}`,
      title: t('rota.deleteShift.title'),
      consequence: t('rota.deleteShift.description', summary),
      confirmLabel: t('rota.deleteShift.confirm'),
      kind: 'destructive',
      onConfirm: deleteShift,
    });
  }

  return (
    <DestructiveButton type="button" className="sm:mr-auto" aria-haspopup="dialog" disabled={isDisabled} onClick={ask}>
      {t('rota.deleteShift.button')}
    </DestructiveButton>
  );
}
