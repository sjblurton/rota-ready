import { formatDate, shiftUpdateKind, type ShiftUpdate } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { ItemDescription } from '@/shadcn/components/ui/item';
import { useShiftTimesFormat } from '@/features/rota/hooks/shift-times-format/shift-times-format';

interface ShiftUpdateLinesProps {
  timeZone: string;
  updates: ShiftUpdate[];
}

export function ShiftUpdateLines({ timeZone, updates }: ShiftUpdateLinesProps) {
  const { t } = useTranslation();
  const shiftTimes = useShiftTimesFormat(timeZone);

  function describe(update: ShiftUpdate) {
    const day = formatDate(new Date(update.startsAt), { timeZone });
    const times = shiftTimes.times(update);
    if (update.kind !== shiftUpdateKind.changed) {
      return t(`rota.notify.update.${update.kind}`, { day, times });
    }
    const previousTimes = shiftTimes.previousTimes(update.previous, update.startsAt);
    return t('rota.notify.update.changed', { day, times, previousTimes });
  }

  return updates.map((update) => (
    <ItemDescription key={`${update.kind}-${update.startsAt}`} className="line-clamp-none tabular-nums">
      {describe(update)}
    </ItemDescription>
  ));
}
