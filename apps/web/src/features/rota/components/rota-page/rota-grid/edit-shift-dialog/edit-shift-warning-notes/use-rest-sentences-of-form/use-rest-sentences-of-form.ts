import { type Shift, type shiftFormSchema } from '@rota-ready/shared';
import { useId } from 'react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { chosenShiftTimes } from '@/features/rota/components/rota-page/rota-grid/chosen-shift-times/chosen-shift-times';
import { useCloseOfRotaDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useNeighbouringWeeks } from '@/features/rota/components/rota-page/rota-grid/use-neighbouring-weeks/use-neighbouring-weeks';
import { useDailyRestSentence } from '@/features/rota/components/rota-page/rota-grid/use-daily-rest-sentence/use-daily-rest-sentence';
import type { ShiftWarningSentence } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  dailyRestWarningsOfTimes,
  type WorkedShift,
} from './daily-rest-warnings-of-times/daily-rest-warnings-of-times';

type ShiftFormInput = z.input<ReturnType<typeof shiftFormSchema>>;

function useShiftsAround(rotaRef: RotaRef, staffMemberId: string, ignoredShiftId: string): WorkedShift[] {
  const week = useRotaWeek(rotaRef);
  const { lastWeek, nextWeek } = useNeighbouringWeeks(rotaRef);
  const weeks = [lastWeek, week, nextWeek].flatMap((each) => each ?? []);
  const here = weeks.flatMap(({ shifts }) => shifts).filter(({ id }) => id !== ignoredShiftId);
  const elsewhere = weeks.flatMap(({ otherDepartmentShifts }) => otherDepartmentShifts);
  return [...here.map((each) => ({ ...each, department: null })), ...elsewhere].filter(
    (each) => each.staffMemberId === staffMemberId,
  );
}

function useHasChangedWhatRestDependsOn() {
  const { control } = useFormContext<ShiftFormInput>();
  const { dirtyFields } = useFormState({ control });
  const { staffMemberId, date, startTime, endTime, untilClose, roleId } = dirtyFields;
  return [staffMemberId, date, startTime, endTime, untilClose, roleId].some(Boolean);
}

type UseRestSentencesOfFormArguments = {
  rotaRef: RotaRef;
  shift: Shift;
  savedRestSentences: ShiftWarningSentence[];
};

export function useRestSentencesOfForm({ rotaRef, shift, savedRestSentences }: UseRestSentencesOfFormArguments) {
  const id = useId();
  const { control } = useFormContext<ShiftFormInput>();
  const [date, startTime, endTime, untilClose, staffMemberId, roleId] = useWatch({
    control,
    name: ['date', 'startTime', 'endTime', 'untilClose', 'staffMemberId', 'roleId'],
  });
  const hasChanged = useHasChangedWhatRestDependsOn();
  const departmentClose = useCloseOfRotaDepartment(rotaRef)({ staffMemberId, roleId: roleId || null });
  const others = useShiftsAround(rotaRef, staffMemberId, shift.id);
  const dailyRestSentence = useDailyRestSentence(departmentClose.timeZone);
  if (!hasChanged) {
    return savedRestSentences;
  }
  const times = chosenShiftTimes({ date, startTime, endTime, untilClose }, departmentClose);
  if (!times) {
    return [];
  }
  return dailyRestWarningsOfTimes({ shiftId: shift.id, times, others }).map((warning, index) => ({
    id: `${id}-${index}`,
    text: dailyRestSentence(warning),
  }));
}
