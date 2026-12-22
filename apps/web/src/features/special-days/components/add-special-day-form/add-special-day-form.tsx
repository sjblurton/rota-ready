import type { BankHoliday, SpecialDayRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { DateField } from '@/features/special-days/components/date-field/date-field';
import { NoteField } from '@/features/special-days/components/note-field/note-field';
import { RepeatEveryYearField } from '@/features/special-days/components/repeat-every-year-field/repeat-every-year-field';
import { SpecialDayHoursFields } from '@/features/special-days/components/special-day-hours-fields/special-day-hours-fields';
import { useSpecialDayForm } from '@/features/special-days/hooks/use-special-day-form/use-special-day-form';
import { useAddSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { newSpecialDayFormValues } from '@/features/special-days/utils/special-day-form-values/special-day-form-values';
import { withBankHoliday } from '@/features/special-days/utils/with-bank-holiday/with-bank-holiday';

interface AddSpecialDayFormProps {
  venueId: string;
  bankHoliday: BankHoliday | null;
  onDone: () => void;
}

export function AddSpecialDayForm({ venueId, bankHoliday, onDone }: AddSpecialDayFormProps) {
  const { t } = useTranslation();
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const form = useSpecialDayForm(newSpecialDayFormValues(bankHoliday, departments));
  const add = useAddSpecialDay(venueId, { form, onSuccess: onDone });

  function save(request: SpecialDayRequest) {
    add.mutate(withBankHoliday(request, bankHoliday));
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(save)(event)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <DateField />
          <NoteField />
        </div>
        <SpecialDayHoursFields venueId={venueId} departments={departments} />
        <RepeatEveryYearField bankHoliday={bankHoliday} />
        <DialogActions
          second={{ label: t('specialDays.form.cancel') }}
          main={{ label: t('specialDays.form.submit'), isSubmit: true, isDisabled: add.isPending }}
        />
      </form>
    </FormProvider>
  );
}
