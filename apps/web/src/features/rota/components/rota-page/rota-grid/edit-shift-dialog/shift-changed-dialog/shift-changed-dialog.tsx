import { formatLocalDate, shiftFormValues, type Shift } from '@rota-ready/shared';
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
} from '@/shadcn/components/ui/alert-dialog';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { changedShiftFields, type ChangedShiftField } from './shift-changes/shift-changes';
import type { ShiftConflict } from '../use-shift-conflict/use-shift-conflict';

interface ShiftChangedDialogProps {
  rotaRef: RotaRef;
  conflict: ShiftConflict;
  action: 'save' | 'delete';
  onKeepTheirs: () => void;
  onSaveMine: () => void;
}

export function ShiftChangedDialog({ rotaRef, conflict, action, onKeepTheirs, onSaveMine }: ShiftChangedDialogProps) {
  const { t } = useTranslation();
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const shiftTimes = useShiftTimesFormat(timeZone);
  const changes = changedShiftFields(conflict);

  const textOf: Record<ChangedShiftField, (shift: Shift) => string> = {
    staffMember: (shift) => staffMembers.find(({ id }) => id === shift.staffMemberId)?.name ?? '',
    times: (shift) => `${formatLocalDate(shiftFormValues({ shift, timeZone }).date)}, ${shiftTimes.times(shift)}`,
    role: (shift) => shift.role,
    notes: (shift) => shift.notes || t('rota.shiftChanged.noNotes'),
  };

  return (
    <AlertDialog open>
      <AlertDialogContent onEscapeKeyDown={(event) => event.preventDefault()}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('rota.shiftChanged.title')}</AlertDialogTitle>
          <AlertDialogDescription>{t('rota.shiftChanged.description')}</AlertDialogDescription>
        </AlertDialogHeader>
        {changes.length === 0 && <p className="text-sm">{t('rota.shiftChanged.nothingShown')}</p>}
        <ul className="flex flex-col gap-1 text-sm">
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
          <AlertDialogCancel onClick={onKeepTheirs}>{t(`rota.shiftChanged.${action}.keepTheirs`)}</AlertDialogCancel>
          <AlertDialogAction
            variant={action === 'delete' ? 'destructive' : 'default'}

            onClick={onSaveMine}
          >
            {t(`rota.shiftChanged.${action}.saveMine`)}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
