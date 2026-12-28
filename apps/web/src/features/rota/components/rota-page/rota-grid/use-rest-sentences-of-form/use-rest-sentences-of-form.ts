import { shiftFormSchema, type ShortRest } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import {
  restBeforeSavingQuery,
  type RestBeforeSavingRequest,
} from '@/features/rota/components/rota-page/rota-grid/rest-before-saving-queries/rest-before-saving-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useDailyRestSentence } from '@/features/rota/components/rota-page/rota-grid/shift-rest-sentences/shift-rest-sentences';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

type UseShiftAsItWouldSaveArguments = {
  closeOfShiftDepartment: CloseOfShiftDepartment;
  shiftId: string | undefined;
};

function useShiftAsItWouldSave({
  closeOfShiftDepartment,
  shiftId,
}: UseShiftAsItWouldSaveArguments): RestBeforeSavingRequest | null {
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [staffMemberId, date, startTime, endTime, untilClose, roleId] = useWatch({
    control,
    name: ['staffMemberId', 'date', 'startTime', 'endTime', 'untilClose', 'roleId'],
  });
  const values = { staffMemberId, date, startTime, endTime, untilClose, roleId, notes: '' };
  const complete = shiftFormSchema(closeOfShiftDepartment).safeParse(values);
  return complete.success ? { ...complete.data, shiftId } : null;
}

type UseRestSentencesOfFormArguments = UseShiftAsItWouldSaveArguments & {
  rotaRef: RotaRef;
  saved: ShortRest[];
};

export function useRestSentencesOfForm({
  rotaRef,
  closeOfShiftDepartment,
  shiftId,
  saved,
}: UseRestSentencesOfFormArguments): string[] {
  const { timeZone } = useRotaWeek(rotaRef);
  const sentence = useDailyRestSentence(timeZone);
  const request = useShiftAsItWouldSave({ closeOfShiftDepartment, shiftId });
  const { data } = useQuery(restBeforeSavingQuery(rotaRef, request));
  const [lastAnswer, setLastAnswer] = useState(data);
  if (data && data !== lastAnswer) {
    setLastAnswer(data);
  }
  return ((data ?? lastAnswer)?.restWarnings ?? saved).map(sentence);
}
