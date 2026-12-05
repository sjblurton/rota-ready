import {
  shiftNeedFieldsOf,
  usualDayFormSchema,
  WEEKDAYS,
  type UsualDayForm,
  type UsualDayRequest,
  type Weekday,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { FormProvider, useController, useForm, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { OpeningPeriodsFields } from '@/features/opening-hours/opening-periods-fields';
import { useSetOpeningHours } from '@/features/opening-hours/opening-hours-mutations';
import { useOpeningDay, type DepartmentRef } from '@/features/opening-hours/opening-hours-queries';
import { DayShiftNeedsFields } from '@/features/shift-needs/day-shift-needs-fields';
import { useShiftNeedsOn } from '@/features/shift-needs/shift-need-queries';

interface EditOpeningHoursDialogProps {
  department: DepartmentRef;
  weekday: Weekday;
}

export function EditOpeningHoursDialog({ department, weekday }: EditOpeningHoursDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const weekdayName = t(`openingHours.weekday.${weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('openingHours.edit.label', { weekday: weekdayName })}
        >
          {t('openingHours.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('openingHours.edit.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('openingHours.edit.description')}</DialogDescription>
        </DialogHeader>
        <EditOpeningHoursForm department={department} weekday={weekday} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditOpeningHoursForm({
  department,
  weekday,
  onDone,
}: EditOpeningHoursDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(department, weekday);
  const shiftNeeds = useShiftNeedsOn(department, weekday);
  const form = useForm<UsualDayForm, unknown, UsualDayRequest>({
    resolver: zodResolver(usualDayFormSchema(weekday)),
    defaultValues: { periods, shiftNeeds: shiftNeeds.map(shiftNeedFieldsOf), copyTo: [] },
  });
  const closed = useWatch({ control: form.control, name: 'periods' }).length === 0;
  const save = useSetOpeningHours(department, { onSuccess: onDone });

  function onSubmit(request: UsualDayRequest) {
    save.mutate(request);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex flex-col gap-4">
          {closed && <p className="text-sm text-muted-foreground">{t('openingHours.closedEveryWeek')}</p>}
          <OpeningPeriodsFields />
        </div>
        <DayShiftNeedsFields department={department} />
        <CopyToOtherDays weekday={weekday} />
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

function CopyToOtherDays({ weekday }: { weekday: Weekday }) {
  const { t } = useTranslation();
  const id = useId();
  const { control } = useFormContext<UsualDayForm>();
  const copyTo = useController({ control, name: 'copyTo' });
  const chosen = copyTo.field.value;

  function toggle(other: Weekday, checked: boolean) {
    copyTo.field.onChange(checked ? [...chosen, other] : chosen.filter((day) => day !== other));
  }

  return (
    <FieldSet className="gap-3">
      <FieldLegend variant="label">{t('openingHours.edit.copyTo')}</FieldLegend>
      <FieldDescription>{t('openingHours.edit.copyToDescription')}</FieldDescription>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {WEEKDAYS.filter((other) => other !== weekday).map((other) => (
          <Field key={other} orientation="horizontal">
            <Checkbox
              id={`${id}-${other}`}
              checked={chosen.includes(other)}
              onCheckedChange={(checked) => toggle(other, checked === true)}
            />
            <FieldLabel htmlFor={`${id}-${other}`} className="font-normal">
              {t(`openingHours.weekday.${other}`)}
            </FieldLabel>
          </Field>
        ))}
      </div>
    </FieldSet>
  );
}
