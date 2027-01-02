import { shiftSchema, type Shift, type shiftFormSchema, type ShiftRequest } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';
import { useTranslation } from 'react-i18next';
import {
  refetchRotaAfterShiftsChange,
  replaceShiftInRota,
  shiftPath,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { useShiftMutation } from '@/features/rota/components/rota-page/rota-grid/shift-mutation/shift-mutation';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { apiPatch } from '@/lib/api/api';
import { useShiftConflict } from '../../use-shift-conflict/use-shift-conflict';

type UseSaveEditedShiftArguments = {
  rotaRef: RotaRef;
  seen: Shift;
  form: UseFormReturn<z.input<ReturnType<typeof shiftFormSchema>>, unknown, ShiftRequest>;
  timeZone: string;
  isStillShown: () => boolean;
  onDone: () => void;
  keepTyping: ((theirs: Shift) => void) | undefined;
};

export function useSaveEditedShift(options: UseSaveEditedShiftArguments) {
  const { rotaRef, seen, form, timeZone, isStillShown, onDone, keepTyping } = options;
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const shownWhenSaved = useRef(false);
  function onSuccess(updated: Shift) {
    shownWhenSaved.current = isStillShown();
    replaceShiftInRota(queryClient, rotaRef, updated);
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    onDone();
  }
  const { onRefused } = useShiftConflict({
    rotaRef,
    shift: seen,
    action: 'save',
    isOpen: isStillShown,
    onDone,
    onAlreadySaved: onSuccess,
    keepTyping,
  });
  function saveRefused(error: unknown, request: ShiftRequest) {
    return onRefused(error, request).then((isDealtWith) => {
      if (!isDealtWith) {
        toastApiError(t, error);
      }
    });
  }
  const edit = useShiftMutation({
    form,
    timeZone,
    send: (request) => apiPatch(shiftPath(rotaRef, seen.id), { ...request, version: seen.version }, shiftSchema),
    onSuccess,
    onRefusedAsChanged: saveRefused,
  });

  function onSubmit(request: ShiftRequest) {
    edit.mutate(request);
  }

  function saveThen(request: ShiftRequest, afterwards: (saved: Shift) => void) {
    edit.mutate(request, {
      onSuccess: (saved) => {
        if (shownWhenSaved.current) {
          afterwards(saved);
        }
      },
    });
  }

  return { isSaving: edit.isPending, onSubmit, saveThen };
}
