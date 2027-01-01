import { shownShiftTimeParts, type Shift } from '@rota-ready/shared';
import { cva } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import type { ShownResponse } from '@/features/staff-links/utils/shown-response/shown-response';
import { shiftMarks } from '@/features/rota/utils/shift-marks/shift-marks';
import { shiftBoxIcons } from './shift-box-icons/shift-box-icons';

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
  '@container flex min-h-13 w-full flex-1 flex-col items-center justify-center rounded-md border-2 border-transparent bg-shift px-0 py-1 text-xs leading-tight font-bold text-shift-foreground tabular-nums',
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
  const times = shownShiftTimeParts(
    { startsAt: new Date(shift.startsAt), endsAt: new Date(shift.endsAt), untilClose: shift.untilClose },
    { timeZone: marks.timeZone, close: t('shiftTimes.close') },
  );
  const shown = shiftBoxIcons(marks);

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
      <span className="flex w-full flex-col items-center gap-0.5 text-shift-box">
        <span>{times.start}</span>
        <span>{times.end}</span>
        {shown.icons.length > 0 && (
          <span aria-hidden="true" className="flex flex-wrap items-center justify-center gap-px">
            {shown.icons.map((name) => {
              const Icon = shiftMarks[name].icon;
              return <Icon key={name} className="size-[1em]" />;
            })}
            {shown.more > 0 && <span>{t('rota.phone.moreMarks', { count: shown.more })}</span>}
          </span>
        )}
      </span>
    </button>
  );
}
