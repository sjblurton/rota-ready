import { formatLocalDate, shiftFormValues, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shadcn/components/ui/alert-dialog';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  changedShiftFields,
  onlyTheEndOfAnUntilCloseShiftDiffers,
  type ChangedShiftField,
} from './shift-changes/shift-changes';
import type { ShiftConflict } from '../use-shift-conflict/use-shift-conflict';

interface ShiftChangedDialogProps {
  rotaRef: RotaRef;
  conflict: ShiftConflict;
  action: 'save' | 'delete';
  onOk: () => void;
}

export function ShiftChangedDialog({ rotaRef, conflict, action, onOk }: ShiftChangedDialogProps) {
  const { t } = useTranslation();
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const shiftTimes = useShiftTimesFormat(timeZone);
  const changes = changedShiftFields(conflict);
  const isEndShown = onlyTheEndOfAnUntilCloseShiftDiffers(conflict);

  const textOf: Record<ChangedShiftField, (shift: Shift) => string> = {
    staffMember: (shift) =>
      staffMembers.find(({ id }) => id === shift.staffMemberId)?.name ?? t('rota.shiftChanged.unknownStaffMember'),
    times: (shift) =>
      `${formatLocalDate(shiftFormValues({ shift, timeZone }).date)}, ${shiftTimes.times(isEndShown ? { ...shift, untilClose: false } : shift)}`,
    role: (shift) => shift.role,
    notes: (shift) => shift.notes || t('rota.shiftChanged.noNotes'),
  };

  return (
    <AlertDialog open onOpenChange={onOk}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('rota.shiftChanged.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('rota.shiftChanged.description')}</AlertDialogDescription>
        </AlertDialogHeader>
        {changes.length === 0 && <p className="text-sm">{t('rota.shiftChanged.nothingShown')}</p>}
        <ul className="flex max-h-[40dvh] min-w-0 flex-col gap-1 overflow-y-auto text-sm break-words">
          {changes.map((field) => (
            <li key={field}>
              {t('rota.shiftChanged.line', {
                field: t(`rota.shiftChanged.field.${field}`),
                now: textOf[field](conflict.now),
                was: textOf[field](conflict.seen),
              })}
            </li>
          ))}
        </ul>
        <p className="text-sm">{t(`rota.shiftChanged.${action}.note`)}</p>
        <AlertDialogFooter>
          <AlertDialogAction>{t('rota.shiftChanged.ok')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
