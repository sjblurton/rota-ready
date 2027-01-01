import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ShiftMarkList } from '@/features/rota/components/shift-mark-list/shift-mark-list';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { KeepsItsHeight } from '@/features/rota/components/rota-page/rota-grid/keeps-its-height/keeps-its-height';
import { useOpenedShiftMarks } from './use-opened-shift-marks';

type PhoneShiftMarkListProps = { rotaRef: RotaRef; shift: Shift };

export function PhoneShiftMarkList({ rotaRef, shift }: PhoneShiftMarkListProps) {
  const { t } = useTranslation();
  const { hadMarksWhenOpened, marks } = useOpenedShiftMarks({ rotaRef, shift });
  if (!hadMarksWhenOpened) {
    return null;
  }

  return (
    <KeepsItsHeight>
      <ShiftMarkList look="dialog" label={t('rota.editShift.marks.label')} marks={marks} />
    </KeepsItsHeight>
  );
}
