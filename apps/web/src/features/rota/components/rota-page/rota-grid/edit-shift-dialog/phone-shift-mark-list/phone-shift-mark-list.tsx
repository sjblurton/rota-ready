import type { Shift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import type { ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';

type PhoneShiftMarkListProps = { rotaRef: RotaRef; shift: Shift };

const markOfResponse = {
  needsCover: 'needsCover',
  pending: 'notSeen',
  noReply: 'noReply',
  confirmed: 'seen',
} as const satisfies Record<ShownResponse, keyof typeof shiftMarks>;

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

  if (listed.length === 0) {
    return null;
  }
  return (
    <ul
      aria-label={t('rota.editShift.marks.label')}
      className="flex flex-col gap-1.5 border-b pb-3 text-sm font-medium"
    >
      {listed.map((mark) => {
        const { icon: Icon } = shiftMarks[mark];
        return (
          <li key={mark} className={cn('flex items-start gap-2', mark === 'needsCover' && 'text-needs-cover')}>
            <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {wordsOf(mark)}
          </li>
        );
      })}
    </ul>
  );
}
