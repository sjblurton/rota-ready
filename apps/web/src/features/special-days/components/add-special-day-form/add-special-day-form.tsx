import type { BankHoliday, SpecialDayRequest } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { CancelButton } from '@/features/special-days/components/cancel-button/cancel-button';
import { DateField } from '@/features/special-days/components/date-field/date-field';
import { NoteField } from '@/features/special-days/components/note-field/note-field';
import { RepeatEveryYearField } from '@/features/special-days/components/repeat-every-year-field/repeat-every-year-field';
import { SaveButton } from '@/features/special-days/components/save-button/save-button';
import { SpecialDayHoursFields } from '@/features/special-days/components/special-day-hours-fields/special-day-hours-fields';
import { useSpecialDayForm } from '@/features/special-days/hooks/use-special-day-form/use-special-day-form';
import { useAddSpecialDay } from '@/features/special-days/queries/special-day-mutations/special-day-mutations';
import { newSpecialDayFormValues } from '@/features/special-days/utils/special-day-form-values/special-day-form-values';
import { withBankHoliday } from '@/features/special-days/utils/with-bank-holiday/with-bank-holiday';

interface AddSpecialDayFormProps {
  venueId: string;
  bankHoliday: BankHoliday | null;
  date?: string;
  onDone: () => void;
}

export function AddSpecialDayForm({ venueId, bankHoliday, date = '', onDone }: AddSpecialDayFormProps) {
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const form = useSpecialDayForm(newSpecialDayFormValues({ date, bankHoliday, departments }));
  const add = useAddSpecialDay(venueId, { form, onSuccess: onDone });
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const formRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving: add.isPending });

  function save(request: SpecialDayRequest) {
    add.mutate(withBankHoliday(request, bankHoliday));
  }

  return (
    <FormProvider {...form}>
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(save)(event)}
      >
        <DialogBody gap="loose">
          {isPhone && <p className="text-sm text-muted-foreground">{t('specialDays.form.description')}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <DateField />
            <NoteField />
          </div>
          <SpecialDayHoursFields venueId={venueId} departments={departments} />
          <RepeatEveryYearField bankHoliday={bankHoliday} />
        </DialogBody>
        <DialogFooter>
          {!isPhone && <CancelButton />}
          <SaveButton saving={add.isPending} />
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
