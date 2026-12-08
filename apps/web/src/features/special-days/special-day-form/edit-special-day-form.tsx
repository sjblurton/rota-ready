import type { BankHoliday, SpecialDay, SpecialDayRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { departmentsQuery } from '@/features/departments/department-queries';
import {
  useAddSpecialDay,
  useEditSpecialDay,
  useRemoveSpecialDay,
} from '@/features/special-days/special-day-mutations';
import { CancelButton } from '@/features/special-days/special-day-form/cancel-button';
import { DateField } from '@/features/special-days/special-day-form/date-field';
import { changeScope, type ChangeScope } from '@/features/special-days/special-day-form/edit-special-day-form/change-scope';
import { ChangeScopeField } from '@/features/special-days/special-day-form/edit-special-day-form/change-scope-field';
import { YearField } from '@/features/special-days/special-day-form/edit-special-day-form/year-field';
import { NoteField } from '@/features/special-days/special-day-form/note-field';
import { RepeatEveryYearField } from '@/features/special-days/special-day-form/repeat-every-year-field';
import { SaveButton } from '@/features/special-days/special-day-form/save-button';
import { specialDayFormValues, withBankHoliday } from '@/features/special-days/special-day-form/special-day-form-values';
import { SpecialDayHoursFields } from '@/features/special-days/special-day-form/special-day-hours-fields';
import { useSpecialDayForm } from '@/features/special-days/special-day-form/use-special-day-form';

function bankHolidayFollowedBy(specialDay: SpecialDay): BankHoliday | null {
  return specialDay.followsBankHoliday && { title: specialDay.followsBankHoliday.title, date: specialDay.date };
}

interface EditSpecialDayFormProps {
  venueId: string;
  specialDay: SpecialDay;
  onDone: () => void;
}

export function EditSpecialDayForm({ venueId, specialDay, onDone }: EditSpecialDayFormProps) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const form = useSpecialDayForm(specialDayFormValues(specialDay, departments));
  const bankHoliday = bankHolidayFollowedBy(specialDay);
  const [scope, setScope] = useState<ChangeScope>(changeScope.everyYear);
  const edit = useEditSpecialDay(venueId, specialDay.id, { form, onSuccess: onDone });
  const addOneYear = useAddSpecialDay(venueId, { form, onSuccess: onDone });
  const remove = useRemoveSpecialDay(venueId, specialDay.id, { onSuccess: onDone });
  const saving = edit.isPending || addOneYear.isPending || remove.isPending;
  const oneYearOnly = scope === changeScope.oneYear;

  function chooseScope(nextScope: ChangeScope) {
    setScope(nextScope);
    form.clearErrors('date');
    form.setValue('date', specialDay.date);
    form.setValue('repeatsEveryYear', nextScope === changeScope.everyYear);
  }

  function save(request: SpecialDayRequest) {
    if (oneYearOnly) addOneYear.mutate(request);
    else edit.mutate(withBankHoliday(request, bankHoliday));
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(save)}>
        {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
        <div className="grid gap-4 sm:grid-cols-2">
          {oneYearOnly ? <YearField specialDay={specialDay} /> : <DateField />}
          <NoteField />
        </div>
        <SpecialDayHoursFields venueId={venueId} departments={departments} />
        {!oneYearOnly && <RepeatEveryYearField bankHoliday={bankHoliday} />}
        <DialogFooter>
          {!oneYearOnly && (
            <Button
              type="button"
              variant="destructive"
              className="sm:mr-auto"
              disabled={saving}
              onClick={() => remove.mutate()}
            >
              {t('specialDays.form.remove')}
            </Button>
          )}
          <CancelButton />
          <SaveButton saving={saving} />
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
