import { shiftTimeParts, type Shift } from '@rota-ready/shared';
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

const fillClassNames = {
  shift: 'bg-shift text-shift-foreground',
  closed: 'bg-closed text-closed-foreground',
  needsCover: 'bg-cover text-cover-foreground',
  needsCoverWarned: 'bg-cover text-cover-foreground inset-ring-2 inset-ring-cover-foreground',
};

const outlineClassNames = {
  none: 'border-transparent',
  drafted: 'border-dashed border-primary',
  warned: 'border-warning-border',
  draftedAndWarned: 'border-dashed border-warning-border',
};

function fillOf({ response, warning, closed }: PhoneShiftMarks): keyof typeof fillClassNames {
  if (response === 'needsCover') {
    return warning ? 'needsCoverWarned' : 'needsCover';
  }
  return closed ? 'closed' : 'shift';
}

function outlineOf({ drafted, warning }: PhoneShiftMarks): keyof typeof outlineClassNames {
  if (drafted && warning) {
    return 'draftedAndWarned';
  }
  if (warning) {
    return 'warned';
  }
  return drafted ? 'drafted' : 'none';
}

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
        'flex min-h-13 w-full flex-1 flex-col items-center justify-center gap-0.5 rounded-md border-2 px-0 py-1 text-xs leading-tight font-bold tabular-nums min-[390px]:text-[0.8125rem]',
        fillClassNames[fillOf(marks)],
        outlineClassNames[outlineOf(marks)],
        className,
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
