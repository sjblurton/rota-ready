import { formatDate, shiftFormSchema, type ShortRest } from '@rota-ready/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import {
  restBeforeSavingQuery,
  type RestBeforeSavingRequest,
} from '@/features/rota/components/rota-page/rota-grid/rest-before-saving-queries/rest-before-saving-queries';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import { useDailyRestSentence } from '@/features/rota/components/rota-page/rota-grid/shift-rest-sentences/shift-rest-sentences';
import type { ShiftWarning } from '@/features/rota/components/rota-page/rota-grid/shift-warnings-line/shift-warnings-line';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { holdsSavedShift, shownRestWarnings, type ShownRestWarnings } from './shown-rest-warnings/shown-rest-warnings';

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
  const values = { staffMemberId, date, startTime, endTime, untilClose, roleId };
  const complete = shiftFormSchema(closeOfShiftDepartment).safeParse({ ...values, notes: '' });
  const request: RestBeforeSavingRequest | null = complete.success ? { ...complete.data, shiftId } : null;
  return { values, request };
}

type SavedShortRest = { values: Parameters<typeof holdsSavedShift>[1]; restWarnings: ShortRest[] };

type UseShownRestWarningsArguments = ReturnType<typeof useShiftAsItWouldSave> & {
  rotaRef: RotaRef;
  saved: SavedShortRest | null;
};

function useShownRestWarnings({ rotaRef, values, request, saved }: UseShownRestWarningsArguments) {
  const { data } = useQuery(restBeforeSavingQuery(rotaRef, request));
  const [shown, setShown] = useState<ShownRestWarnings | null>(null);
  const next = shownRestWarnings({
    shown,
    staffMemberId: values.staffMemberId,
    canBeSaved: request !== null,
    answer: data?.restWarnings,
    saved: saved && holdsSavedShift(values, saved.values) ? saved.restWarnings : null,
  });
  if (JSON.stringify(next) !== JSON.stringify(shown)) {
    setShown(next);
  }
  return next.restWarnings;
}

type UseRestSentencesOfFormArguments = UseShiftAsItWouldSaveArguments & {
  rotaRef: RotaRef;
  saved: SavedShortRest | null;
};

export function useRestSentencesOfForm({
  rotaRef,
  closeOfShiftDepartment,
  shiftId,
  saved,
}: UseRestSentencesOfFormArguments): ShiftWarning[] {
  const { t } = useTranslation();
  const { timeZone } = useRotaWeek(rotaRef);
  const sentence = useDailyRestSentence(timeZone);
  const shiftAsItWouldSave = useShiftAsItWouldSave({ closeOfShiftDepartment, shiftId });
  return useShownRestWarnings({ ...shiftAsItWouldSave, rotaRef, saved }).map((warning) => ({
    title: t('rota.shiftWarningTitle.shortRest', {
      day: formatDate(new Date(warning.otherShift.startsAt), { timeZone }),
    }),
    text: sentence(warning),
  }));
}
