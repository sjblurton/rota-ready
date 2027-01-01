import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ShiftMarkList } from '@/features/rota/components/shift-mark-list/shift-mark-list';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useWorkingShiftMarks } from './use-working-shift-marks';

type WorkingShiftMarksProps = { rotaRef: RotaRef; shift: Shift; name: string; times: string };

export function WorkingShiftMarks({ rotaRef, shift, name, times }: WorkingShiftMarksProps) {
  const { t } = useTranslation();
  const marks = useWorkingShiftMarks({ rotaRef, shift });
  return <ShiftMarkList look="row" label={t('rota.daySheet.marksLabel', { name, times })} marks={marks} />;
}
