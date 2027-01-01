import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { askToConfirm } from '@/components/confirm-dialog/confirm-dialog';
import { useShiftChangeLines } from '@/features/rota/components/rota-page/use-shift-change-lines/use-shift-change-lines';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

export interface ShiftConflict {
  seen: Shift;
  now: Shift;
}

type TellShiftChangedArguments = {
  conflict: ShiftConflict;
  action: 'save' | 'delete';
  onOk: () => void;
};

export function useTellShiftChanged(rotaRef: RotaRef) {
  const { t } = useTranslation();
  const { changeLines } = useShiftChangeLines(rotaRef);

  return ({ conflict, action, onOk }: TellShiftChangedArguments) => {
    const changes = changeLines(conflict);

    askToConfirm({
      actionKey: `shift-changed:${conflict.now.id}`,
      title: t('rota.shiftChanged.title'),
      consequence: `${t('rota.shiftChanged.description')} ${t(`rota.shiftChanged.${action}.note`)}`,
      lines: changes.length === 0 ? [t('rota.shiftChanged.nothingShown')] : changes,
      confirmLabel: t('rota.shiftChanged.ok'),
      kind: 'notice',
      onOk,
    });
  };
}
