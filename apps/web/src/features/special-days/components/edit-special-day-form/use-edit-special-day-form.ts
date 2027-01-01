import type { BankHoliday, SpecialDay, SpecialDayRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { useSpecialDayForm } from '@/features/special-days/hooks/use-special-day-form/use-special-day-form';
import {
  useAddSpecialDay,
  useEditSpecialDay,
  useIsSavingSpecialDay,
  useRemoveSpecialDay,
} from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { specialDayFormValues } from '@/features/special-days/utils/special-day-form-values/special-day-form-values';
import { withBankHoliday } from '@/features/special-days/utils/with-bank-holiday/with-bank-holiday';
import { changeScope, type ChangeScope } from './change-scope';

function bankHolidayFollowedBy(specialDay: SpecialDay): BankHoliday | null {
  return specialDay.followsBankHoliday && { title: specialDay.followsBankHoliday.title, date: specialDay.date };
}

type SpecialDayFormReturn = ReturnType<typeof useSpecialDayForm>;

function useChangeScope(form: SpecialDayFormReturn, specialDay: SpecialDay) {
  const [scope, setScope] = useState<ChangeScope>(changeScope.everyYear);

  function chooseScope(nextScope: ChangeScope) {
    setScope(nextScope);
    form.clearErrors('date');
    form.setValue('date', specialDay.date, { shouldDirty: true });
    form.setValue('repeatsEveryYear', nextScope === changeScope.everyYear, { shouldDirty: true });
  }

  return { scope, isOneYearOnly: scope === changeScope.oneYear, chooseScope };
}

type UseSpecialDayChangesArguments = {
  venueId: string;
  specialDay: SpecialDay;
  form: SpecialDayFormReturn;
  onDone: () => void;
};

function useSpecialDayChanges({ venueId, specialDay, form, onDone }: UseSpecialDayChangesArguments) {
  const edit = useEditSpecialDay({ venueId, specialDayId: specialDay.id }, { form, onSuccess: onDone });
  const oneYearMutation = useAddSpecialDay(venueId, { form, onSuccess: onDone });
  const remove = useRemoveSpecialDay(
    { venueId, specialDayId: specialDay.id },
    { onSuccess: onDone, showsErrorToast: true },
  );
  return { edit, oneYearMutation, remove };
}

export function useEditSpecialDayForm(venueId: string, specialDay: SpecialDay, onDone: () => void) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const form = useSpecialDayForm(specialDayFormValues(specialDay, departments));
  const bankHoliday = bankHolidayFollowedBy(specialDay);
  const { scope, isOneYearOnly, chooseScope } = useChangeScope(form, specialDay);
  const { edit, oneYearMutation, remove } = useSpecialDayChanges({ venueId, specialDay, form, onDone });
  const isSaving = useIsSavingSpecialDay(venueId);

  function save(request: SpecialDayRequest) {
    if (isOneYearOnly) {
      oneYearMutation.mutate(request);
    } else {
      edit.mutate(withBankHoliday(request, bankHoliday));
    }
  }

  return {
    form,
    departments,
    bankHoliday,
    scope,
    oneYearOnly: isOneYearOnly,
    saving: isSaving,
    chooseScope,
    save,
    remove: () => remove.mutate(),
  };
}
