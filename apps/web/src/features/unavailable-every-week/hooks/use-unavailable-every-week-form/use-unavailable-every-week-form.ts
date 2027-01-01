import {
  unavailableEveryWeekRequestSchema,
  type UnavailableEveryWeekForm,
  type UnavailableEveryWeekRequest,
  unavailableTime,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

export type UnavailableEveryWeekFormController = UseFormReturn<
  UnavailableEveryWeekForm,
  unknown,
  UnavailableEveryWeekRequest
>;

export const blankUnavailableEveryWeekForm: UnavailableEveryWeekForm = {
  days: '',
  time: unavailableTime.all_day,
  startsAt: '',
  endsAt: '',
};

export function useUnavailableEveryWeekForm({ isSaving = false }: { isSaving?: boolean } = {}) {
  const form: UnavailableEveryWeekFormController = useForm({
    resolver: zodResolver(unavailableEveryWeekRequestSchema),
    defaultValues: blankUnavailableEveryWeekForm,
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving: isSaving });

  return { form, unsavedChangesRef };
}
