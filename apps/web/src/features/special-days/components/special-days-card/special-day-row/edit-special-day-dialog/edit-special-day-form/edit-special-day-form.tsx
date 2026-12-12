import type { BankHoliday, SpecialDay, SpecialDayRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/shadcn/components/ui/dialog';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { CancelButton } from '@/features/special-days/components/cancel-button/cancel-button';
import { DateField } from '@/features/special-days/components/date-field/date-field';
import { NoteField } from '@/features/special-days/components/note-field/note-field';
import { RepeatEveryYearField } from '@/features/special-days/components/repeat-every-year-field/repeat-every-year-field';
import { SameNoteWarning } from '@/features/special-days/components/same-note-warning/same-note-warning';
import { SaveButton } from '@/features/special-days/components/save-button/save-button';
import { SpecialDayHoursFields } from '@/features/special-days/components/special-day-hours-fields/special-day-hours-fields';
import { useSpecialDayForm } from '@/features/special-days/hooks/use-special-day-form/use-special-day-form';
import {
  useAddSpecialDay,
  useEditSpecialDay,
  useRemoveSpecialDay,
} from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { specialDayFormValues } from '@/features/special-days/utils/special-day-form-values/special-day-form-values';
import { withBankHoliday } from '@/features/special-days/utils/with-bank-holiday/with-bank-holiday';
import { changeScope, type ChangeScope } from './change-scope';
import { ChangeScopeField } from './change-scope-field/change-scope-field';
import { YearField } from './year-field/year-field';

function bankHolidayFollowedBy(specialDay: SpecialDay): BankHoliday | null {
  return specialDay.followsBankHoliday && { title: specialDay.followsBankHoliday.title, date: specialDay.date };
}

export function EditSpecialDayForm({
  venueId,
  specialDay,
  onDone,
}: {
  venueId: string;
  specialDay: SpecialDay;
  onDone: () => void;
}) {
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
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(save)(event)}>
        {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
        <div className="grid gap-4 sm:grid-cols-2">
          {oneYearOnly ? <YearField specialDay={specialDay} /> : <DateField />}
          <NoteField />
        </div>
        <SameNoteWarning venueId={venueId} editedSpecialDayId={specialDay.id} />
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
