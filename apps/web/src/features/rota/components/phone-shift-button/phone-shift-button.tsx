import { shiftTimeParts, type Shift } from '@rota-ready/shared';
import { cva } from 'class-variance-authority';
import { Check, FileText, Hand, MessageSquareOff, Pencil, type LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import type { ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';
import { shiftBoxIcons, type ShiftBoxIcon } from './shift-box-icons/shift-box-icons';

const icons = {
  needsCover: Hand,
  notSeen: MessageSquareOff,
  changed: Pencil,
  note: FileText,
  seen: Check,
} as const satisfies Record<ShiftBoxIcon, LucideIcon>;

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

const shiftBox = cva(
  'flex min-h-13 w-full flex-1 flex-col items-center justify-center gap-0.5 rounded-md border-2 border-transparent bg-shift px-0 py-1 text-xs leading-tight font-bold text-shift-foreground tabular-nums min-[390px]:text-[0.8125rem]',
  {
    variants: {
      closed: { true: 'bg-closed text-closed-foreground' },
      needsCover: { true: 'bg-needs-cover text-needs-cover-foreground' },
      drafted: { true: 'border-dashed border-primary' },
      warning: { true: 'border-warning-border' },
    },
    compoundVariants: [{ needsCover: true, warning: true, class: 'inset-ring-2 inset-ring-needs-cover-foreground' }],
  },
);

type PhoneShiftButtonProps = ComponentProps<'button'> & {
  shift: Pick<Shift, 'startsAt' | 'endsAt' | 'untilClose'>;
  label: string;
  marks: PhoneShiftMarks;
};

export function PhoneShiftButton({ shift, label, marks, className, ...buttonProps }: PhoneShiftButtonProps) {
  const { t } = useTranslation();
  const times = shiftTimeParts(new Date(shift.startsAt), new Date(shift.endsAt), { timeZone: marks.timeZone });
  const shown = shiftBoxIcons(marks);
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
        shiftBox({
          closed: marks.closed,
          needsCover: marks.response === 'needsCover',
          drafted: marks.drafted,
          warning: marks.warning,
          className,
        }),
      )}
      {...buttonProps}
    >
      <span>{times.start}</span>
      <span>{end}</span>
      {shown.icons.length > 0 && (
        <span aria-hidden="true" className="flex items-center justify-center gap-0.5">
          {shown.icons.map((name) => {
            const Icon = icons[name];
            return <Icon key={name} className="size-3" />;
          })}
          {shown.more > 0 && (
            <span className="text-[0.6875rem]">{t('rota.phone.moreMarks', { count: shown.more })}</span>
          )}
        </span>
      )}
    </button>
  );
}
