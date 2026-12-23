import {
  unavailableEveryWeekRequestSchema,
  type UnavailableEveryWeekForm,
  type UnavailableEveryWeekRequest,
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
  time: 'all_day',
  startsAt: '',
  endsAt: '',
};

export function useUnavailableEveryWeekForm() {
  const form: UnavailableEveryWeekFormController = useForm({
    resolver: zodResolver(unavailableEveryWeekRequestSchema),
    defaultValues: blankUnavailableEveryWeekForm,
  });
  const unsavedChangesRef = useUnsavedChangesRef(form.formState.isDirty);

  return { form, unsavedChangesRef };
}
