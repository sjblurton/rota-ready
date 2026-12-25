import { shiftResponse, type Shift } from '@rota-ready/shared';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';

type PhoneShiftMarkListProps = { rotaRef: RotaRef; shift: Shift };

type ListedMark = { icon: LucideIcon; words: string; className?: string };

export function PhoneShiftMarkList({ rotaRef, shift }: PhoneShiftMarkListProps) {
  const { t } = useTranslation();
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: false });
  const reason = shift.coverRequest?.reason;
  const { needsCover, notSeen, noReply, seen, changed, note, drafted } = shiftMarks;
  const all: (ListedMark | false)[] = [
    marks.response === 'needsCover' && {
      icon: needsCover.icon,
      words: reason ? t('rota.editShift.needsCover', { reason }) : t(needsCover.words),
      className: 'text-needs-cover',
    },
    marks.response === shiftResponse.pending && { icon: notSeen.icon, words: t(notSeen.words) },
    marks.response === 'noReply' && { icon: noReply.icon, words: t(noReply.words) },
    marks.response === shiftResponse.confirmed && { icon: seen.icon, words: t(seen.words) },
    marks.changed && { icon: changed.icon, words: t(changed.words) },
    marks.note && { icon: note.icon, words: t('rota.editShift.marks.noteBelow') },
    marks.drafted && { icon: drafted.icon, words: t(drafted.words) },
  ];
  const listed = all.filter((mark) => mark !== false);
  if (listed.length === 0) {
    return null;
  }
  return (
    <ul
      aria-label={t('rota.editShift.marks.label')}
      className="flex flex-col gap-1.5 border-b pb-3 text-sm font-medium"
    >
      {listed.map(({ icon: Icon, words, className }) => (
        <li key={words} className={cn('flex items-start gap-2', className)}>
          <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {words}
        </li>
      ))}
    </ul>
  );
}
