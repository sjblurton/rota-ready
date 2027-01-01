import type { Shift } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { markOfResponse } from '@/features/rota/utils/mark-of-response/mark-of-response';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';

type UseOpenedShiftMarksArguments = { rotaRef: RotaRef; shift: Shift };

export function useOpenedShiftMarks({ rotaRef, shift }: UseOpenedShiftMarksArguments) {
  const { t } = useTranslation();
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: false });
  const response = marks.response ? markOfResponse[marks.response] : undefined;
  const reason = shift.coverRequest?.reason;
  const others = (['changed', 'note', 'drafted'] as const).filter((mark) => marks[mark]);

  function responseWords(mark: NonNullable<typeof response>) {
    if (mark === 'needsCover' && reason) {
      return t('rota.editShift.needsCover', { reason });
    }
    return t(shiftMarks[mark].words);
  }

  function otherWords(mark: (typeof others)[number]) {
    return t(mark === 'note' ? 'rota.editShift.marks.noteBelow' : shiftMarks[mark].words);
  }

  const [openedResponse] = useState(() => (response ? [{ mark: response, words: responseWords(response) }] : []));
  const [openedOthers] = useState(() => new Set(others));

  return {
    hadMarksWhenOpened: openedResponse.length + openedOthers.size > 0,
    marks: [
      ...openedResponse,
      ...others.filter((mark) => openedOthers.has(mark)).map((mark) => ({ mark, words: otherWords(mark) })),
    ],
  };
}
