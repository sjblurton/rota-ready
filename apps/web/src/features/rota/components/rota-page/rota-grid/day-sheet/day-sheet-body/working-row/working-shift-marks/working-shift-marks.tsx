import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ShiftMarkList } from '@/features/rota/components/shift-mark-list/shift-mark-list';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { markOfResponse } from '@/features/rota/utils/mark-of-response/mark-of-response';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';

type WorkingShiftMarksProps = { rotaRef: RotaRef; shift: Shift; name: string; times: string };

export function WorkingShiftMarks({ rotaRef, shift, name, times }: WorkingShiftMarksProps) {
  const { t } = useTranslation();
  const warnings = useShiftWarnings(rotaRef, shift);
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: warnings.sentences.length > 0 });
  const listed = [
    ...(marks.response ? [markOfResponse[marks.response]] : []),
    ...(['warning', 'changed', 'note', 'drafted'] as const).filter((mark) => marks[mark]),
  ];
  return (
    <ShiftMarkList
      look="row"
      label={t('rota.daySheet.marksLabel', { name, times })}
      marks={listed.map((mark) => ({ mark, words: t(shiftMarks[mark].words) }))}
    />
  );
}
