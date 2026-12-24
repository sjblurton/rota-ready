import { closeDownTimeRequestSchema, type CloseDownTimeRequest, type Department } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useSetCloseDownTime } from '@/features/departments/queries/department-mutations/department-mutations';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

type UseCloseDownPhoneFormArguments = { venueId: string; department: Department; onDone: () => void };

export function useCloseDownPhoneForm({ venueId, department, onDone }: UseCloseDownPhoneFormArguments) {
  const form = useForm({
    resolver: zodResolver(closeDownTimeRequestSchema),
    defaultValues: { closeDownMinutes: department.closeDownMinutes },
  });
  const formRef = useUnsavedChangesRef(form.formState.isDirty);
  const save = useSetCloseDownTime({ venueId, departmentId: department.id }, { onSuccess: onDone });

  return {
    formRef,
    register: form.register,
    error: form.formState.errors.closeDownMinutes,
    isSaving: save.isPending || form.formState.isSubmitting,
    submit: form.handleSubmit((request: CloseDownTimeRequest) => save.mutate(request)),
  };
}
