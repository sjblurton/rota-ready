import {
  departmentFormHours,
  departmentFormHoursSchema,
  type Department,
  type SpecialDayForm,
} from '@rota-ready/shared';
import { useId } from 'react';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { AccordionContent, AccordionTrigger } from '@/shadcn/components/ui/accordion';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { OpeningPeriodsFields } from '@/features/opening-hours/components/opening-periods-fields/opening-periods-fields';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { choiceHoursShown, type ChoiceStyle } from './choice-hours-shown';
import { useHoursOfEachChoice, type DepartmentHoursChoice } from './use-hours-of-each-choice';

type DepartmentHoursFieldsProps = {
  venueId: string;
  department: Department;
  index: number;
};

export function DepartmentHoursFields({ venueId, department, index }: DepartmentHoursFieldsProps) {
  const { t } = useTranslation();
  const id = useId();
  const { control, formState } = useFormContext<SpecialDayForm>();
  const hours = useController({ control, name: `departments.${index}.hours` });
  const periodsError = formState.errors.departments?.[index]?.periods;
  const hoursOfEachChoice = useHoursOfEachChoice(venueId, department, index);

  const isPhone = usePhoneLayout();

  function choiceText(choice: DepartmentHoursChoice, style: ChoiceStyle) {
    const { onlyHours, hours } = choiceHoursShown(choice, style, hoursOfEachChoice);
    if (onlyHours) {
      return hours;
    }
    const label =
      style === 'option'
        ? t(`specialDays.form.departmentHours.${choice}`)
        : t(`specialDays.form.departmentSummary.${choice}`);
    return hours ? t('specialDays.form.choiceWithHours', { choice: label, hours }) : label;
  }

  const summary = choiceText(hours.field.value, 'summary');
  const looks = isPhone
    ? {
        trigger: 'min-h-16',
        text: 'flex min-w-0 flex-1 flex-col gap-0.5 wrap-anywhere',
        name: 'text-base font-semibold',
        select: '[&_select]:h-12 [&_select]:text-base',
        ownHours: 'gap-3',
      }
    : {
        trigger: '',
        text: 'flex flex-1 flex-wrap items-baseline justify-between gap-x-3',
        name: 'font-medium',
        select: '',
        ownHours: 'gap-4 rounded-md border p-3',
      };

  return (
    <>
      <AccordionTrigger
        aria-label={t('specialDays.form.departmentSummaryLabel', { department: department.name, summary })}
        className={`items-center gap-2 py-2 font-normal hover:no-underline ${looks.trigger}`}
      >
        <span className={looks.text}>
          <span className={looks.name}>{department.name}</span>
          <span className="text-muted-foreground">{summary}</span>
        </span>
      </AccordionTrigger>
      <AccordionContent className="flex h-auto flex-col gap-4 pt-1">
        <Field className={looks.select}>
          <FieldLabel htmlFor={id} className="sr-only">
            {department.name}
          </FieldLabel>
          <NativeSelect id={id} look="full" {...hours.field}>
            {departmentFormHoursSchema.options.map((option) => (
              <NativeSelectOption key={option} value={option}>
                {isPhone ? t(`specialDays.form.departmentHours.${option}`) : choiceText(option, 'option')}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {hours.field.value === departmentFormHours.open && (
          <FieldSet className={looks.ownHours}>
            <FieldLegend variant="label">
              {t('specialDays.form.departmentPeriods', { department: department.name })}
            </FieldLegend>
            <OpeningPeriodsFields name={`departments.${index}.periods`} look={isPhone ? 'card' : 'compact'} />
            <FieldError errors={[periodsError?.root ?? periodsError]} />
          </FieldSet>
        )}
      </AccordionContent>
    </>
  );
}
