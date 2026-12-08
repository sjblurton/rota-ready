import { departmentFormHours, departmentFormHoursSchema, type Department, type SpecialDayForm } from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AccordionContent, AccordionTrigger } from '@/components/ui/accordion';
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { OpeningPeriodsFields } from '@/features/opening-hours/opening-periods-fields';
import { useHoursOfEachChoice, type DepartmentHoursChoice } from '@/features/special-days/special-day-form/special-day-hours-fields/departments-hours-fields/department-hours-fields/use-hours-of-each-choice';

export function DepartmentHoursFields({ venueId, department, index }: { venueId: string; department: Department; index: number }) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: `departments.${index}.hours` });
  const periodsError = formState.errors.departments?.[index]?.periods;
  const hoursOfEachChoice = useHoursOfEachChoice(venueId, department, index);

  function withHours(label: string, choice: DepartmentHoursChoice) {
    const choiceHours = hoursOfEachChoice[choice];
    return choiceHours ? t('specialDays.form.choiceWithHours', { choice: label, hours: choiceHours }) : label;
  }

  function optionText(choice: DepartmentHoursChoice) {
    return withHours(t(`specialDays.form.departmentHours.${choice}`), choice);
  }

  function summaryOf(choice: DepartmentHoursChoice) {
    const ownHours = hoursOfEachChoice[departmentFormHours.open];
    if (choice === departmentFormHours.open && ownHours) return ownHours;
    return withHours(t(`specialDays.form.departmentSummary.${choice}`), choice);
  }

  const summary = summaryOf(hours.field.value);

  return (
    <>
      <AccordionTrigger
        aria-label={t('specialDays.form.departmentSummaryLabel', { department: department.name, summary })}
        className="items-center gap-2 py-2 font-normal hover:no-underline"
      >
        <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-medium">{department.name}</span>
          <span className="text-muted-foreground">{summary}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="flex h-auto flex-col gap-4 pt-1">
        <Field>
          <FieldLabel htmlFor={id} className="sr-only">
            {department.name}
          </FieldLabel>
          <NativeSelect id={id} className="w-full" {...hours.field}>
            {departmentFormHoursSchema.options.map((option) => (
              <NativeSelectOption key={option} value={option}>
                {optionText(option)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {hours.field.value === departmentFormHours.open && (
          <FieldSet className="gap-4 rounded-md border p-3">
            <FieldLegend variant="label">{t('specialDays.form.departmentPeriods', { department: department.name })}</FieldLegend>
            <OpeningPeriodsFields name={`departments.${index}.periods`} />
            <FieldError errors={[periodsError?.root ?? periodsError]} />
          </FieldSet>
        )}
      </AccordionContent>
    </>
  );
}
