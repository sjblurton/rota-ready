import type { SpecialDay } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { Button } from '@/shadcn/components/ui/button';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { CancelButton } from '@/features/special-days/components/cancel-button/cancel-button';
import { DateField } from '@/features/special-days/components/date-field/date-field';
import { NoteField } from '@/features/special-days/components/note-field/note-field';
import { RepeatEveryYearField } from '@/features/special-days/components/repeat-every-year-field/repeat-every-year-field';
import { SaveButton } from '@/features/special-days/components/save-button/save-button';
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
        <DialogBody gap="loose">
          {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
          <div className="grid gap-4 sm:grid-cols-2">
            {oneYearOnly ? <YearField specialDay={specialDay} /> : <DateField />}
            <NoteField />
          </div>
          <SpecialDayHoursFields venueId={venueId} departments={departments} />
          {!oneYearOnly && <RepeatEveryYearField bankHoliday={bankHoliday} />}
        </DialogBody>
        <DialogFooter>
          {!oneYearOnly && (
            <Button type="button" variant="destructive" className="mr-auto" disabled={saving} onClick={() => remove()}>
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
