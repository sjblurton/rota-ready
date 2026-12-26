import type { DayShiftNeed, Weekday } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { OpeningPeriodsFields } from '@/features/opening-hours/components/opening-periods-fields/opening-periods-fields';
import { useEditDayForm } from '@/features/opening-hours/hooks/use-edit-day-form/use-edit-day-form';
import { DayShiftNeedsFields } from '@/features/shift-needs/components/day-shift-needs-fields/day-shift-needs-fields';
import { Button } from '@/shadcn/components/ui/button';
import { CopyDayButtons } from './copy-day-buttons/copy-day-buttons';

type DayPhoneFormProps = {
  department: DepartmentRef;
  weekday: Weekday;
  shiftNeeds: DayShiftNeed[] | null;
  onDone: () => void;
};

export function DayPhoneForm({ department, weekday, shiftNeeds, onDone }: DayPhoneFormProps) {
  const { t } = useTranslation();
  const { form, formRef, hasShiftNeeds, isClosed, isSaving, submit } = useEditDayForm({
    department,
    weekday,
    shiftNeeds,
    onDone,
  });

  return (
    <FormProvider {...form}>
      <form ref={formRef} noValidate onSubmit={(event) => void submit(event)}>
        <DialogBody gap="loose">
          <div className="flex flex-col gap-3">
            {isClosed && <p>{t('openingHours.closedEveryWeek')}</p>}
            <OpeningPeriodsFields look="card" />
          </div>
          {hasShiftNeeds && <DayShiftNeedsFields department={department} look="card" />}
          <CopyDayButtons weekday={weekday} withShiftNeeds={hasShiftNeeds} />
        </DialogBody>
        <DialogFooter>
          <Button type="submit" disabled={isSaving}>
            {t('openingHours.edit.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
