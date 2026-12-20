import { shiftResponse, type Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Badge } from '@/shadcn/components/ui/badge';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/edit-shift-dialog/use-phone-shift-marks/use-phone-shift-marks';

type PhoneShiftStatusWordsProps = { rotaRef: RotaRef; shift: Shift };

export function PhoneShiftStatusWords({ rotaRef, shift }: PhoneShiftStatusWordsProps) {
  const { t } = useTranslation();
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: false });
  const words = [
    ...(marks.response === 'noReply' ||
    marks.response === shiftResponse.pending ||
    marks.response === shiftResponse.confirmed
      ? [t(`shiftResponse.${marks.response}`)]
      : []),
    ...(marks.changed ? [t('rota.changed')] : []),
    ...(marks.drafted ? [t('rota.draft.draftedBadge')] : []),
  ];
  if (words.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1">
      {words.map((word) => (
        <li key={word}>
          <Badge variant="secondary">{word}</Badge>
        </li>
      ))}
    </ul>
  );
}
