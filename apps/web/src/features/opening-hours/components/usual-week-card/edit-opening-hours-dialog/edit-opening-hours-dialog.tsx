import {
  shiftNeedFieldsOf,
  usualDayFormSchema,
  WEEKDAYS,
  type DayShiftNeed,
  type UsualDayForm,
  type UsualDayRequest,
  type Weekday,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { FormProvider, useController, useForm, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { OpeningPeriodsFields } from '@/features/opening-hours/components/opening-periods-fields/opening-periods-fields';
import { useSetOpeningHours } from './opening-hours-mutations/opening-hours-mutations';
import {
  useOpeningDay,
  type DepartmentRef,
} from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { DayShiftNeedsFields } from '@/features/shift-needs/components/day-shift-needs-fields/day-shift-needs-fields';
import { useShiftNeedsOn } from '@/features/shift-needs/queries/shift-need-queries/shift-need-queries';

interface EditOpeningHoursDialogProps {
  department: DepartmentRef;
  weekday: Weekday;
  hasShiftNeeds: boolean;
}

export function EditOpeningHoursDialog({ department, weekday, hasShiftNeeds }: EditOpeningHoursDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const weekdayName = t(`openingHours.weekday.${weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t(hasShiftNeeds ? 'openingHours.edit.labelWithShiftNeeds' : 'openingHours.edit.label', {
            weekday: weekdayName,
          })}
        >
          {t('openingHours.edit.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {t(hasShiftNeeds ? 'openingHours.edit.titleWithShiftNeeds' : 'openingHours.edit.title', {
              weekday: weekdayName,
            })}
          </DialogTitle>
          <DialogDescription>{t('openingHours.edit.description')}</DialogDescription>
        </DialogHeader>
        {hasShiftNeeds ? (
          <EditDayWithShiftNeeds department={department} weekday={weekday} onDone={() => setOpen(false)} />
        ) : (
          <EditDayForm department={department} weekday={weekday} shiftNeeds={null} onDone={() => setOpen(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface EditDayProps {
  department: DepartmentRef;
  weekday: Weekday;
  onDone: () => void;
}

function EditDayWithShiftNeeds({ department, weekday, onDone }: EditDayProps) {
  const shiftNeeds = useShiftNeedsOn(department, weekday);
  return <EditDayForm department={department} weekday={weekday} shiftNeeds={shiftNeeds} onDone={onDone} />;
}

function EditDayForm({
  department,
  weekday,
  shiftNeeds,
  onDone,
}: EditDayProps & { shiftNeeds: DayShiftNeed[] | null }) {
  const { t } = useTranslation();
  const { periods } = useOpeningDay(department, weekday);
  const withShiftNeeds = shiftNeeds !== null;
  const form = useForm<UsualDayForm, unknown, UsualDayRequest>({
    resolver: zodResolver(usualDayFormSchema(weekday)),
    defaultValues: { periods, shiftNeeds: (shiftNeeds ?? []).map(shiftNeedFieldsOf), copyTo: [] },
  });
  const closed = useWatch({ control: form.control, name: 'periods' }).length === 0;
  const save = useSetOpeningHours(department, { withShiftNeeds, onSuccess: onDone });

  function onSubmit(request: UsualDayRequest) {
    save.mutate(withShiftNeeds ? request : { weekdays: request.weekdays, periods: request.periods });
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
        <div className="flex flex-col gap-4">
          {closed && <p className="text-sm text-muted-foreground">{t('openingHours.closedEveryWeek')}</p>}
          <OpeningPeriodsFields />
        </div>
        {withShiftNeeds && <DayShiftNeedsFields department={department} />}
        <CopyToOtherDays weekday={weekday} withShiftNeeds={withShiftNeeds} />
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

function CopyToOtherDays({ weekday, withShiftNeeds }: { weekday: Weekday; withShiftNeeds: boolean }) {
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
      <FieldDescription>
        {t(
          withShiftNeeds ? 'openingHours.edit.copyToDescriptionWithShiftNeeds' : 'openingHours.edit.copyToDescription',
        )}
      </FieldDescription>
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
