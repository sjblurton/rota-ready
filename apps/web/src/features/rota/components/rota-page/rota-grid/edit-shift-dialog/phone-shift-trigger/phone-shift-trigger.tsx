import { shiftResponse, shiftTimeParts, type Shift } from '@rota-ready/shared';
import { Check, FileText, Lock, MessageSquareOff, Pencil, Sparkles, TriangleAlert, X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { usePhoneShiftMarks } from '@/features/rota/components/rota-page/rota-grid/edit-shift-dialog/use-phone-shift-marks/use-phone-shift-marks';

type PhoneShiftTriggerProps = ComponentProps<'button'> & {
  rotaRef: RotaRef;
  shift: Shift;
  label: string;
  warned: boolean;
};

export function PhoneShiftTrigger({
  rotaRef,
  shift,
  label,
  warned,
  className,
  ...buttonProps
}: PhoneShiftTriggerProps) {
  const { t } = useTranslation();
  const marks = usePhoneShiftMarks({ rotaRef, shift, warned });
  const times = shiftTimeParts(new Date(shift.startsAt), new Date(shift.endsAt), { timeZone: marks.timeZone });
  const isDeclined = marks.response === shiftResponse.declined;
  const isConfirmed = marks.response === shiftResponse.confirmed;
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
        'flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-md border-2 px-0.5 py-1 text-xs leading-tight font-medium tabular-nums',
        isDeclined && 'border-transparent bg-destructive text-white',
        !isDeclined && 'border-transparent bg-success text-success-foreground',
        marks.warning && 'border-warning-border',
        className,
      )}
      {...buttonProps}
    >
      <span>{times.start}</span>
      <span>{end}</span>
      <span aria-hidden="true" className="flex min-h-3 flex-wrap items-center justify-center gap-0.5">
        {marks.warning && <TriangleAlert className="size-3" />}
        {marks.note && <FileText className="size-3" />}
        {isConfirmed && <Check className="size-3" />}
        {isDeclined && <X className="size-3" />}
        {marks.response === 'noReply' && <MessageSquareOff className="size-3" />}
        {marks.closed && <Lock className="size-3" />}
        {marks.changed && <Pencil className="size-3" />}
        {marks.drafted && <Sparkles className="size-3" />}
      </span>
    </button>
  );
}
