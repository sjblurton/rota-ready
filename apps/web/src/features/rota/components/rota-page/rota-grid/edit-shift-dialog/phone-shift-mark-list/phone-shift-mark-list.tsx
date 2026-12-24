import { shiftResponse, type Shift } from '@rota-ready/shared';
import { Check, FileText, Hand, MessageSquareOff, Pencil, Sparkles, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/use-phone-shift-marks/use-phone-shift-marks';

type PhoneShiftMarkListProps = { rotaRef: RotaRef; shift: Shift };

type ListedMark = { icon: LucideIcon; words: string; className?: string };

export function PhoneShiftMarkList({ rotaRef, shift }: PhoneShiftMarkListProps) {
  const { t } = useTranslation();
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned: false });
  const reason = shift.coverRequest?.reason;
  const all: (ListedMark | false)[] = [
    marks.response === 'needsCover' && {
      icon: Hand,
      words: reason ? t('rota.editShift.needsCover', { reason }) : t('shiftResponse.needsCover'),
      className: 'text-cover',
    },
    marks.response === shiftResponse.pending && { icon: MessageSquareOff, words: t('rota.editShift.marks.notSeen') },
    marks.response === 'noReply' && { icon: MessageSquareOff, words: t('shiftResponse.noReply') },
    marks.response === shiftResponse.confirmed && { icon: Check, words: t('shiftResponse.confirmed') },
    marks.changed && { icon: Pencil, words: t('rota.editShift.marks.changed') },
    marks.note && { icon: FileText, words: t('rota.editShift.marks.note') },
    marks.drafted && { icon: Sparkles, words: t('rota.draft.draftedBadge') },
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
