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
import { keptAnswer, type KeptAnswer } from './kept-answer/kept-answer';

type UseShiftAsItWouldSaveArguments = {
  closeOfShiftDepartment: CloseOfShiftDepartment;
  shiftId: string | undefined;
};

function useShiftAsItWouldSave({ closeOfShiftDepartment, shiftId }: UseShiftAsItWouldSaveArguments) {
  const { control } = useFormContext<z.input<ReturnType<typeof shiftFormSchema>>>();
  const [staffMemberId, date, startTime, endTime, untilClose, roleId] = useWatch({
    control,
    name: ['staffMemberId', 'date', 'startTime', 'endTime', 'untilClose', 'roleId'],
  });
  const values = { staffMemberId, date, startTime, endTime, untilClose, roleId, notes: '' };
  const complete = shiftFormSchema(closeOfShiftDepartment).safeParse(values);
  const request: RestBeforeSavingRequest | null = complete.success ? { ...complete.data, shiftId } : null;
  return { staffMemberId, request };
}

type RestBeforeSaving = { restWarnings: ShortRest[] };

function useKeptRestAnswer(rotaRef: RotaRef, request: RestBeforeSavingRequest | null) {
  const { data } = useQuery(restBeforeSavingQuery(rotaRef, request));
  const [kept, setKept] = useState<KeptAnswer<RestBeforeSaving> | null>(null);
  const next = keptAnswer({ kept, request, answer: data });
  if (next !== kept) {
    setKept(next);
  }
  return next?.answer;
}

type SavedShortRest = { staffMemberId: string; restWarnings: ShortRest[] };

type UseRestSentencesOfFormArguments = UseShiftAsItWouldSaveArguments & {
  rotaRef: RotaRef;
  saved: SavedShortRest | null;
};

export function useRestSentencesOfForm({
  rotaRef,
  closeOfShiftDepartment,
  shiftId,
  saved,
}: UseRestSentencesOfFormArguments): string[] {
  const { timeZone } = useRotaWeek(rotaRef);
  const sentence = useDailyRestSentence(timeZone);
  const { staffMemberId, request } = useShiftAsItWouldSave({ closeOfShiftDepartment, shiftId });
  const answer = useKeptRestAnswer(rotaRef, request);
  const stillSaved = saved?.staffMemberId === staffMemberId ? saved.restWarnings : [];
  return (answer?.restWarnings ?? stillSaved).map(sentence);
}
