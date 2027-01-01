import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ShiftMarkList } from '@/features/rota/components/shift-mark-list/shift-mark-list';
import { markOfResponse } from '@/features/rota/utils/mark-of-response/mark-of-response';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';

type PhoneShiftMarkListProps = { rotaRef: RotaRef; shift: Shift };

export function PhoneShiftMarkList({ rotaRef, shift }: PhoneShiftMarkListProps) {
  const { t } = useTranslation();
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: false });
  const reason = shift.coverRequest?.reason;
  const listed = [
    ...(marks.response ? [markOfResponse[marks.response]] : []),
    ...(['changed', 'note', 'drafted'] as const).filter((mark) => marks[mark]),
  ];

  function wordsOf(mark: (typeof listed)[number]) {
    if (mark === 'needsCover' && reason) {
      return t('rota.editShift.needsCover', { reason });
    }
    if (mark === 'note') {
      return t('rota.editShift.marks.noteBelow');
    }
    return t(shiftMarks[mark].words);
  }

  return (
    <ShiftMarkList
      look="dialog"
      label={t('rota.editShift.marks.label')}
      marks={listed.map((mark) => ({ mark, words: wordsOf(mark) }))}
    />
  );
}
