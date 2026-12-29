import type { SpecialDay } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { CancelButton } from '@/features/special-days/components/cancel-button/cancel-button';
import { DateField } from '@/features/special-days/components/date-field/date-field';
import { NoteField } from '@/features/special-days/components/note-field/note-field';
import { PhoneFormDescription } from '@/features/special-days/components/phone-form-description/phone-form-description';
import { RepeatEveryYearField } from '@/features/special-days/components/repeat-every-year-field/repeat-every-year-field';
import { SaveButton } from '@/features/special-days/components/save-button/save-button';
import { SpecialDayHoursFields } from '@/features/special-days/components/special-day-hours-fields/special-day-hours-fields';
import { ChangeScopeField } from './change-scope-field/change-scope-field';
import { ComputerRemoveSpecialDayButton } from './computer-remove-special-day-button/computer-remove-special-day-button';
import { PhoneRemoveSpecialDayButton } from './phone-remove-special-day-button/phone-remove-special-day-button';
import { useEditSpecialDayForm } from './use-edit-special-day-form';
import { YearField } from './year-field/year-field';

type EditSpecialDayFormProps = {
  venueId: string;
  specialDay: SpecialDay;
  onDone: () => void;
};

export function EditSpecialDayForm({ venueId, specialDay, onDone }: EditSpecialDayFormProps) {
  const { form, departments, bankHoliday, scope, oneYearOnly, saving, chooseScope, save, remove } =
    useEditSpecialDayForm(venueId, specialDay, onDone);
  const formRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving: saving });

  return (
    <FormProvider {...form}>
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(save)(event)}
      >
        <DialogBody gap="loose">
          <PhoneFormDescription />
          {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
          <div className="grid gap-4 sm:grid-cols-2">
            {oneYearOnly ? <YearField specialDay={specialDay} /> : <DateField />}
            <NoteField />
          </div>
          <SpecialDayHoursFields venueId={venueId} departments={departments} />
          {!oneYearOnly && <RepeatEveryYearField bankHoliday={bankHoliday} />}
          {!oneYearOnly && (
            <PhoneRemoveSpecialDayButton venueId={venueId} specialDay={specialDay} disabled={saving} onDone={onDone} />
          )}
        </DialogBody>
        <DialogFooter>
          {!oneYearOnly && <ComputerRemoveSpecialDayButton disabled={saving} onRemove={remove} />}
          <CancelButton />
          <SaveButton saving={saving} />
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
