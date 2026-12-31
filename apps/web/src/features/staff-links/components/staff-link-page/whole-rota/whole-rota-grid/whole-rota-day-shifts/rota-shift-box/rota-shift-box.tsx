import { shiftTimeParts, type StaffLinkRotaShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shadcn/lib/utils';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';

interface RotaShiftBoxProps {
  shift: StaffLinkRotaShift;
  timeZone: string;
  isOwn: boolean;
}

export function RotaShiftBox({ shift, timeZone, isOwn }: RotaShiftBoxProps) {
  const { t } = useTranslation();
  const { times } = useShiftTimesFormat(timeZone);
  const parts = shiftTimeParts(new Date(shift.startsAt), new Date(shift.endsAt), { timeZone });

  return (
    <span
      className={cn(
        '@container flex min-h-13 w-full flex-1 flex-col items-center justify-center rounded-md py-1 text-xs leading-tight font-bold tabular-nums',
        isOwn ? 'bg-primary text-primary-foreground' : 'bg-shift text-shift-foreground',
      )}
    >
      <span className="sr-only">{times(shift)}</span>
      <span aria-hidden="true" className="flex w-full flex-col items-center gap-0.5 text-shift-box">
        <span>{parts.start}</span>
        <span>{shift.untilClose ? t('shiftTimes.close') : parts.end}</span>
      </span>
    </span>
  );
}
