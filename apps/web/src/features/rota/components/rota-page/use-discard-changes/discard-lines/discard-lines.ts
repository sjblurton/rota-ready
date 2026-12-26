import { formatDate, type DiscardPreview, type NamedShiftTimes, type UnsentChange } from '@rota-ready/shared';
import type { TFunction } from 'i18next';

interface DiscardLinesArguments {
  t: TFunction;
  timeZone: string;
  times: (shift: NamedShiftTimes) => string;
}

export function discardLines(
  { changes, comingBack }: Pick<DiscardPreview, 'changes' | 'comingBack'>,
  { t, timeZone, times }: DiscardLinesArguments,
) {
  function describe(shift: NamedShiftTimes) {
    const day = formatDate(new Date(shift.startsAt), { timeZone });
    return t('rota.discard.shift', { name: shift.name, day, times: times(shift) });
  }

  function lineOf({ current, lastSent, keptReason }: UnsentChange) {
    if (keptReason) {
      const shift = lastSent ?? current;
      return shift && t(`rota.discard.kept.${keptReason}`, { name: shift.name, shift: describe(shift) });
    }
    if (!lastSent) {
      return current && t('rota.discard.delete', { shift: describe(current) });
    }
    if (!current) {
      return t('rota.discard.bringBack', { shift: describe(lastSent) });
    }
    return t('rota.discard.putBack', { shift: describe(lastSent), current: describe(current) });
  }

  const keptFirst = changes.toSorted((a, b) => Number(!a.keptReason) - Number(!b.keptReason));
  const shiftLines = keptFirst.flatMap((change) => lineOf(change) ?? []);
  const peopleLines = comingBack.map(({ name }) => t('rota.discard.comesBack', { name }));
  return [...shiftLines, ...peopleLines];
}
