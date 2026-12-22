import { formatLocalDate, shiftFormValues, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  changedShiftFields,
  onlyTheEndOfAnUntilCloseShiftDiffers,
  type ChangedShiftField,
} from './shift-changes/shift-changes';

export interface ShiftConflict {
  seen: Shift;
  now: Shift;
}

type AskShiftChangedArguments = {
  conflict: ShiftConflict;
  action: 'save' | 'delete';
  onOk: () => void;
};

export function useAskShiftChanged(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const shiftTimes = useShiftTimesFormat(timeZone);

  return ({ conflict, action, onOk }: AskShiftChangedArguments) => {
    const isEndShown = onlyTheEndOfAnUntilCloseShiftDiffers(conflict);
    const textOf: Record<ChangedShiftField, (shift: Shift) => string> = {
      staffMember: (shift) =>
        staffMembers.find(({ id }) => id === shift.staffMemberId)?.name ?? t('rota.shiftChanged.unknownStaffMember'),
      times: (shift) =>
        `${formatLocalDate(shiftFormValues({ shift, timeZone }).date)}, ${shiftTimes.times(isEndShown ? { ...shift, untilClose: false } : shift)}`,
      role: (shift) => shift.role,
      notes: (shift) => shift.notes || t('rota.shiftChanged.noNotes'),
    };
    const changes = changedShiftFields(conflict).map((field) =>
      t('rota.shiftChanged.line', {
        field: t(`rota.shiftChanged.field.${field}`),
        now: textOf[field](conflict.now),
        was: textOf[field](conflict.seen),
      }),
    );

    askToConfirm({
      actionKey: `shift-changed:${conflict.now.id}`,
      title: t('rota.shiftChanged.title'),
      consequence: `${t('rota.shiftChanged.description')} ${t(`rota.shiftChanged.${action}.note`)}`,
      lines: changes.length === 0 ? [t('rota.shiftChanged.nothingShown')] : changes,
      confirmLabel: t('rota.shiftChanged.ok'),
      isAcknowledgement: true,
      onConfirm: () => {
        onOk();
        return Promise.resolve();
      },
    });
  };
}
