import type { SpecialDay } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { CancelButton } from '@/features/special-days/components/cancel-button/cancel-button';
import { DateField } from '@/features/special-days/components/date-field/date-field';
import { NoteField } from '@/features/special-days/components/note-field/note-field';
import { RepeatEveryYearField } from '@/features/special-days/components/repeat-every-year-field/repeat-every-year-field';
import { SaveButton } from '@/features/special-days/components/save-button/save-button';
import { SpecialDayHoursFields } from '@/features/special-days/components/special-day-hours-fields/special-day-hours-fields';
import { ChangeScopeField } from './change-scope-field/change-scope-field';
import { RemoveSpecialDayButton } from './remove-special-day-button/remove-special-day-button';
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
  const isPhone = usePhoneLayout();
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
          {isPhone && <p className="text-sm text-muted-foreground">{t('specialDays.form.description')}</p>}
          {specialDay.repeatsEveryYear && <ChangeScopeField scope={scope} onChange={chooseScope} />}
          <div className="grid gap-4 sm:grid-cols-2">
            {oneYearOnly ? <YearField specialDay={specialDay} /> : <DateField />}
            <NoteField />
          </div>
          <SpecialDayHoursFields venueId={venueId} departments={departments} />
          {!oneYearOnly && <RepeatEveryYearField bankHoliday={bankHoliday} />}
          {isPhone && !oneYearOnly && (
            <RemoveSpecialDayButton venueId={venueId} specialDay={specialDay} disabled={saving} onDone={onDone} />
          )}
        </DialogBody>
        <DialogFooter>
          {!isPhone && !oneYearOnly && (
            <Button type="button" variant="destructive" className="mr-auto" disabled={saving} onClick={() => remove()}>
              {t('specialDays.form.remove')}
            </Button>
          )}
          {!isPhone && <CancelButton />}
          <SaveButton saving={saving} />
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
