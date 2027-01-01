import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { markOfResponse } from '@/features/rota/utils/mark-of-response/mark-of-response';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';

type UseWorkingShiftMarksArguments = { rotaRef: RotaRef; shift: Shift };

export function useWorkingShiftMarks({ rotaRef, shift }: UseWorkingShiftMarksArguments) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const warnings = useShiftWarnings(rotaRef, shift);
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: warnings.sentences.length > 0 });
  if (!isPhone) {
    return [];
  }
  const listed = [
    ...(marks.response ? [markOfResponse[marks.response]] : []),
    ...(['warning', 'changed', 'note', 'drafted'] as const).filter((mark) => marks[mark]),
  ];
  return listed.map((mark) => ({ mark, words: t(shiftMarks[mark].words) }));
}
