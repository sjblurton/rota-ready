import {
  shiftNeedFieldsOf,
  usualDayFormSchema,
  type DayShiftNeed,
  type UsualDayForm,
  type UsualDayRequest,
  type Weekday,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { Button } from '@/shadcn/components/ui/button';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { OpeningPeriodsFields } from '@/features/opening-hours/components/opening-periods-fields/opening-periods-fields';
import { CopyToOtherDays } from './copy-to-other-days/copy-to-other-days';
import { useSetOpeningHours } from './opening-hours-mutations/opening-hours-mutations';
import { useOpeningDay } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { DayShiftNeedsFields } from '@/features/shift-needs/components/day-shift-needs-fields/day-shift-needs-fields';

type EditDayFormProps = {
  department: DepartmentRef;
  weekday: Weekday;
  shiftNeeds: DayShiftNeed[] | null;
  onDone: () => void;
};

export function EditDayForm({ department, weekday, shiftNeeds, onDone }: EditDayFormProps) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(department, weekday);
  const hasShiftNeeds = shiftNeeds !== null;
  const form = useForm<UsualDayForm, unknown, UsualDayRequest>({
    resolver: zodResolver(usualDayFormSchema(weekday)),
    defaultValues: { periods, shiftNeeds: (shiftNeeds ?? []).map(shiftNeedFieldsOf), copyTo: [] },
  });
  const isClosed = useWatch({ control: form.control, name: 'periods' }).length === 0;
  const save = useSetOpeningHours(department, { withShiftNeeds: hasShiftNeeds, onSuccess: onDone });

  function onSubmit(request: UsualDayRequest) {
    save.mutate(hasShiftNeeds ? request : { weekdays: request.weekdays, periods: request.periods });
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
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
            <Button type="button" variant="outline">
              {t('openingHours.edit.cancel')}
            </Button>
          </DialogClose>
          <Button type="submit" disabled={save.isPending}>
            {t('openingHours.edit.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
