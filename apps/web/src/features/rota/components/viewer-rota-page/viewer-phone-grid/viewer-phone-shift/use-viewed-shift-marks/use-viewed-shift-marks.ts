import type { ViewedShift } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import type { PhoneShiftMarks } from '@/features/rota/components/phone-shift-button/phone-shift-button';
import { shownResponse } from '@/features/staff-links/utils/shown-response/shown-response';

type UseViewedShiftMarksArguments = { shift: ViewedShift; timeZone: string };

export function useViewedShiftMarks({ shift, timeZone }: UseViewedShiftMarksArguments): PhoneShiftMarks {
  const { t } = useTranslation();
  const response = shownResponse(shift.response, shift.started);
  return {
    warning: false,
    note: false,
    response,
    closed: false,
    changed: false,
    drafted: false,
    names: [t(`shiftResponse.${response}`)],
    timeZone,
  };
}
