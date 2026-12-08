import type { BankHoliday, SpecialDayRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { FormProvider } from 'react-hook-form';
import { DialogFooter } from '@/components/ui/dialog';
import { departmentsQuery } from '@/features/departments/department-queries';
import { useAddSpecialDay } from '@/features/special-days/special-day-mutations';
import { CancelButton } from '@/features/special-days/special-day-form/cancel-button';
import { DateField } from '@/features/special-days/special-day-form/date-field';
import { NoteField } from '@/features/special-days/special-day-form/note-field';
import { RepeatEveryYearField } from '@/features/special-days/special-day-form/repeat-every-year-field';
import { SaveButton } from '@/features/special-days/special-day-form/save-button';
import { newSpecialDayFormValues, withBankHoliday } from '@/features/special-days/special-day-form/special-day-form-values';
import { SpecialDayHoursFields } from '@/features/special-days/special-day-form/special-day-hours-fields';
import { useSpecialDayForm } from '@/features/special-days/special-day-form/use-special-day-form';

interface AddSpecialDayFormProps {
  venueId: string;
  bankHoliday: BankHoliday | null;
  onDone: () => void;
}

export function AddSpecialDayForm({ venueId, bankHoliday, onDone }: AddSpecialDayFormProps) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const form = useSpecialDayForm(newSpecialDayFormValues(bankHoliday, departments));
  const add = useAddSpecialDay(venueId, { form, onSuccess: onDone });

  function save(request: SpecialDayRequest) {
    add.mutate(withBankHoliday(request, bankHoliday));
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(save)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField />
          <NoteField />
        </div>
        <SpecialDayHoursFields venueId={venueId} departments={departments} />
        <RepeatEveryYearField bankHoliday={bankHoliday} />
        <DialogFooter>
          <CancelButton />
          <SaveButton saving={add.isPending} />
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
