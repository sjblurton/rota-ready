import { type DayShiftNeed, type Weekday } from '@rota-ready/shared';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { Button } from '@/shadcn/components/ui/button';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { OpeningPeriodsFields } from '@/features/opening-hours/components/opening-periods-fields/opening-periods-fields';
import { useEditDayForm } from '@/features/opening-hours/hooks/use-edit-day-form/use-edit-day-form';
import { DayShiftNeedsFields } from '@/features/shift-needs/components/day-shift-needs-fields/day-shift-needs-fields';
import { CopyToOtherDays } from './copy-to-other-days/copy-to-other-days';

type EditDayFormProps = {
  department: DepartmentRef;
  weekday: Weekday;
  shiftNeeds: DayShiftNeed[] | null;
  onDone: () => void;
};

export function EditDayForm({ department, weekday, shiftNeeds, onDone }: EditDayFormProps) {
  const { t } = useTranslation();
  const { form, formRef, hasShiftNeeds, isClosed, isSaving, submit } = useEditDayForm({
    department,
    weekday,
    shiftNeeds,
    onDone,
  });

  return (
    <FormProvider {...form}>
      <form ref={formRef} noValidate className="flex flex-col gap-6" onSubmit={(event) => void submit(event)}>
        <DialogBody gap="loose">
          <div className="flex flex-col gap-4">
            {isClosed && <p className="text-sm text-muted-foreground">{t('openingHours.closedEveryWeek')}</p>}
            <OpeningPeriodsFields />
          </div>
          {hasShiftNeeds && <DayShiftNeedsFields department={department} />}
          <CopyToOtherDays weekday={weekday} withShiftNeeds={hasShiftNeeds} />
        </DialogBody>
        <DialogFooter>
          <DialogClose asChild>
            <DialogCancel>{t('openingHours.edit.cancel')}</DialogCancel>
          </DialogClose>
          <Button type="submit" disabled={isSaving}>
            {t('openingHours.edit.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
