import type { SpecialDay } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogActions } from '@/components/dialog-actions/dialog-actions';
import { DateField } from '@/features/special-days/components/date-field/date-field';
import { NoteField } from '@/features/special-days/components/note-field/note-field';
import { RepeatEveryYearField } from '@/features/special-days/components/repeat-every-year-field/repeat-every-year-field';
import { SpecialDayHoursFields } from '@/features/special-days/components/special-day-hours-fields/special-day-hours-fields';
import { ChangeScopeField } from './change-scope-field/change-scope-field';
import { useEditSpecialDayForm } from './use-edit-special-day-form';
import { YearField } from './year-field/year-field';

type EditSpecialDayFormProps = {
  venueId: string;
  specialDay: SpecialDay;
  onDone: () => void;
};

export function EditSpecialDayForm({ venueId, specialDay, onDone }: EditSpecialDayFormProps) {
  const { t } = useTranslation();
  const { form, departments, bankHoliday, scope, oneYearOnly, saving, chooseScope, save, remove } =
    useEditSpecialDayForm(venueId, specialDay, onDone);

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(save)(event)}>
        {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
        <div className="grid gap-4 sm:grid-cols-2">
          {oneYearOnly ? <YearField specialDay={specialDay} /> : <DateField />}
          <NoteField />
        </div>
        <SpecialDayHoursFields venueId={venueId} departments={departments} />
        {!oneYearOnly && <RepeatEveryYearField bankHoliday={bankHoliday} />}
        <DialogActions
          more={
            oneYearOnly
              ? []
              : [
                  {
                    label: t('specialDays.form.remove'),
                    isDestructive: true,
                    isDisabled: saving,
                    onClick: () => remove(),
                  },
                ]
          }
          second={{ label: t('specialDays.form.cancel') }}
          main={{ label: t('specialDays.form.submit'), isSubmit: true, isDisabled: saving }}
        />
      </form>
    </FormProvider>
  );
}
