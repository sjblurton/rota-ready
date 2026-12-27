import {
  unavailableDateRequestSchema,
  type UnavailableDateForm,
  type UnavailableDateRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

export type UnavailableDateFormController = UseFormReturn<UnavailableDateForm, unknown, UnavailableDateRequest>;

export const blankUnavailableDateForm: UnavailableDateForm = { firstDate: '', lastDate: '', note: '' };

export function useUnavailableDateForm({ isSaving = false }: { isSaving?: boolean } = {}) {
  const form: UnavailableDateFormController = useForm({
    resolver: zodResolver(unavailableDateRequestSchema),
    defaultValues: blankUnavailableDateForm,
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving: isSaving });

  return { form, unsavedChangesRef };
}
