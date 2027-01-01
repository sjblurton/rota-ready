import { formatTime, type shiftFormSchema } from '@rota-ready/shared';
import { useController, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import {
  isStartAfterClose,
  untilCloseEndsAt,
} from '@/features/rota/components/rota-page/rota-grid/until-close-ends-at/until-close-ends-at';
import {
  useIsAddingSeveralDays,
  usePickedDates,
} from '@/features/rota/components/rota-page/rota-grid/picked-days/picked-days';
import { untilCloseLengthMinutes } from './shift-length/shift-length';

type Form = z.input<ReturnType<typeof shiftFormSchema>>;

function useUntilCloseBox() {
  const { control, formState, clearErrors } = useFormContext<Form>();
  const { field } = useController({ control, name: 'untilClose' });

  function onCheckedChange(checked: boolean | 'indeterminate') {
    clearErrors('root');
    clearErrors(['untilClose', 'endTime']);
    field.onChange(checked === true);
  }

  return {
    isChecked: field.value ?? false,
    onCheckedChange,
    untilCloseError: formState.errors.untilClose,
    endTimeError: formState.errors.endTime,
  };
}

export function useShiftEndField(closeOfShiftDepartment: CloseOfShiftDepartment) {
  const { t } = useTranslation();
  const { control } = useFormContext<Form>();
  const [date, startTime, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'staffMemberId', 'roleId'],
  });
  const box = useUntilCloseBox();
  const isSeveralDays = useIsAddingSeveralDays();
  const pickedDates = usePickedDates(date);
  const departmentClose = closeOfShiftDepartment({ staffMemberId, roleId: roleId || null });
  const { timeZone, closeDownMinutes } = departmentClose;
  const closesAt = untilCloseEndsAt({ date, startTime }, departmentClose);
  const closeTime = closesAt && formatTime(closesAt, { timeZone });
  const isAfterClose = pickedDates.every((picked) => isStartAfterClose({ date: picked, startTime }, departmentClose));
  const closeSentence = isSeveralDays
    ? t('rota.addDays.endsAtEachClose')
    : closeTime && t('rota.shift.endsAtClose', { time: closeTime, closeDownMinutes });
  const untilCloseEnd = {
    time: isSeveralDays ? null : closeTime,
    lengthMinutes: isSeveralDays ? null : untilCloseLengthMinutes({ date, startTime }, departmentClose),
    isInvalid: !!box.untilCloseError,
  };

  return {
    timeZone,
    isChecked: box.isChecked,
    onCheckedChange: box.onCheckedChange,
    isDisabled: isAfterClose && !box.isChecked,
    isInvalid: !!box.untilCloseError,
    shownError: box.isChecked ? box.untilCloseError : box.endTimeError,
    untilCloseEnd: box.isChecked ? untilCloseEnd : null,
    closeSentence: box.isChecked && !box.untilCloseError ? closeSentence : null,
  };
}
