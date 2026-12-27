import {
  shiftNeedFieldsOf,
  usualDayFormSchema,
  type DayShiftNeed,
  type UsualDayForm,
  type UsualDayRequest,
  type Weekday,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { useSetOpeningHours } from '@/features/opening-hours/queries/opening-hours-mutations/opening-hours-mutations';
import { useOpeningDay } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';

type UseEditDayFormArguments = {
  department: DepartmentRef;
  weekday: Weekday;
  shiftNeeds: DayShiftNeed[] | null;
  onDone: () => void;
};

export function useEditDayForm({ department, weekday, shiftNeeds, onDone }: UseEditDayFormArguments) {
  const { periods } = useOpeningDay(department, weekday);
  const hasShiftNeeds = shiftNeeds !== null;
  const form = useForm<UsualDayForm, unknown, UsualDayRequest>({
    resolver: zodResolver(usualDayFormSchema(weekday)),
    defaultValues: { periods, shiftNeeds: (shiftNeeds ?? []).map(shiftNeedFieldsOf), copyTo: [] },
  });
  const isClosed = useWatch({ control: form.control, name: 'periods' }).length === 0;
  const save = useSetOpeningHours(department, { withShiftNeeds: hasShiftNeeds, onSuccess: onDone });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving: save.isPending });

  function onSubmit(request: UsualDayRequest) {
    save.mutate(hasShiftNeeds ? request : { weekdays: request.weekdays, periods: request.periods });
  }

  return {
    form,
    formRef: unsavedChangesRef,
    hasShiftNeeds,
    isClosed,
    isSaving: save.isPending || form.formState.isSubmitting,
    submit: form.handleSubmit(onSubmit),
  };
}
