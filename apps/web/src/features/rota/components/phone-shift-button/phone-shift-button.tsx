import { shiftResponse, shiftTimeParts, type Shift } from '@rota-ready/shared';
import { Check, FileText, Lock, MessageSquareOff, Pencil, Sparkles, TriangleAlert, X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import type { ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';

export interface PhoneShiftMarks {
  warning: boolean;
  note: boolean;
  response: ShownResponse | null;
  closed: boolean;
  changed: boolean;
  drafted: boolean;
  names: string[];
  timeZone: string;
}

type PhoneShiftButtonProps = ComponentProps<'button'> & {
  shift: Pick<Shift, 'startsAt' | 'endsAt' | 'untilClose'>;
  label: string;
  marks: PhoneShiftMarks;
};

export function PhoneShiftButton({ shift, label, marks, className, ...buttonProps }: PhoneShiftButtonProps) {
  const { t } = useTranslation();
  const times = shiftTimeParts(new Date(shift.startsAt), new Date(shift.endsAt), { timeZone: marks.timeZone });
  const isNeedingCover = marks.response === 'needsCover';
  const isSeen = marks.response === shiftResponse.confirmed;
  const hasIcons =
    marks.warning ||
    marks.note ||
    isSeen ||
    isNeedingCover ||
    marks.response === 'noReply' ||
    marks.closed ||
    marks.changed ||
    marks.drafted;
  let end = times.end;
  if (shift.untilClose) {
    end = t('shiftTimes.close');
  } else if (times.extraDays > 0) {
    end = t('rota.phone.nextDayEnd', { end: times.end, days: times.extraDays });
  }

  return (
    <button
      type="button"
      aria-label={marks.names.length > 0 ? t('rota.phone.shiftName', { label, marks: marks.names.join(', ') }) : label}
      className={cn(
        'flex min-h-13 w-full flex-1 flex-col items-center justify-center gap-0.5 rounded-md border-2 px-0 py-1 text-xs leading-tight font-bold tabular-nums min-[390px]:text-[0.8125rem]',
        isNeedingCover && 'border-transparent bg-destructive text-white',
        !isNeedingCover && 'border-transparent bg-shift text-shift-foreground',
        marks.warning && 'border-warning-border',
        className,
      )}
      {...buttonProps}
    >
      <span>{times.start}</span>
      <span>{end}</span>
      {hasIcons && (
        <span aria-hidden="true" className="flex flex-wrap items-center justify-center gap-0.5">
          {marks.warning && <TriangleAlert className="size-3" />}
          {marks.note && <FileText className="size-3" />}
          {isSeen && <Check className="size-3" />}
          {isNeedingCover && <X className="size-3" />}
          {marks.response === 'noReply' && <MessageSquareOff className="size-3" />}
          {marks.closed && <Lock className="size-3" />}
          {marks.changed && <Pencil className="size-3" />}
          {marks.drafted && <Sparkles className="size-3" />}
        </span>
      )}
    </button>
  );
}
