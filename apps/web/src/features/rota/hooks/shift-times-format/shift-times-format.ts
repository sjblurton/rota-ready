import {
  formatPreviousShiftTimes,
  formatShownShiftTimes,
  type ShiftTimesResponse,
  type ShownShiftTimesFormatOptions,
} from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';

function toShownTimes({ startsAt, endsAt, untilClose }: ShiftTimesResponse) {
  return { startsAt: new Date(startsAt), endsAt: new Date(endsAt), untilClose };
}

export function useShiftTimesFormat(timeZone: string) {
  const { t } = useTranslation();
  const options: ShownShiftTimesFormatOptions = {
    timeZone,
    formatUntilClose: (start) => t('shiftTimes.untilClose', { start }),
  };
  return {
    options,
    times: (shift: ShiftTimesResponse) => formatShownShiftTimes(toShownTimes(shift), options),
    previousTimes: (previous: ShiftTimesResponse, currentStartsAt: string) =>
      formatPreviousShiftTimes(toShownTimes(previous), new Date(currentStartsAt), options),
  };
}
