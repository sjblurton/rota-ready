import {
  newShiftNeedFieldValues,
  type DayShiftNeed,
  type ShiftNeedFieldValues,
  type UsualDayForm,
} from '@rota-ready/shared';
import { useState } from 'react';
import { useFieldArray, useFormContext, useFormState, useWatch, type FieldArrayWithId } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';
import { Button } from '@/shadcn/components/ui/button';
import { FieldDescription, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import type { DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import {
  ShiftNeedFields,
  useDepartmentRoles,
  type FormWithShiftNeeds,
  type ShiftNeedName,
} from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
import { useShiftNeedText } from '@/features/shift-needs/hooks/shift-need-text/shift-need-text';

type ShiftNeedRow = FieldArrayWithId<UsualDayForm, 'shiftNeeds'>;

function useExpandedShiftNeeds(rows: ShiftNeedRow[]) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  const { errors, submitCount } = useFormState({ control, name: 'shiftNeeds' });
  const [expanded, setExpanded] = useState<string[]>([]);
  const [seen, setSeen] = useState(() => ({ rowIds: rows.map(({ id }) => id), submitCount }));
  const added = rows.filter(({ id }) => !seen.rowIds.includes(id)).map(({ id }) => id);
  const submitted = submitCount !== seen.submitCount;

  if (added.length > 0 || submitted) {
    const withErrors = submitted ? rows.filter((_, index) => errors.shiftNeeds?.[index]).map(({ id }) => id) : [];
    setSeen({ rowIds: rows.map(({ id }) => id), submitCount });
    setExpanded([...new Set([...expanded, ...added, ...withErrors])]);
  }

  return { expanded, setExpanded };
}

function dayShiftNeedOf({
  roleId,
  startTime,
  fromOpening,
  endTime,
  untilClose,
  headcount,
}: ShiftNeedFieldValues): DayShiftNeed {
  return {
    roleId,
    startTime: fromOpening ? null : startTime,
    endTime: untilClose ? null : endTime,
    headcount: Number(headcount),
  };
}

export function DayShiftNeedsFields({ department }: { department: DepartmentRef }) {
  const { t } = useTranslation();
  const [firstRole] = useDepartmentRoles(department);
  const { control } = useFormContext<UsualDayForm>();
  const shiftNeedRows = useFieldArray({ control, name: 'shiftNeeds' });
  const { expanded, setExpanded } = useExpandedShiftNeeds(shiftNeedRows.fields);

  return (
    <FieldSet className="gap-3">
      <FieldLegend>{t('shiftNeeds.day.legend')}</FieldLegend>
      <FieldDescription>{t('shiftNeeds.day.description')}</FieldDescription>
      {shiftNeedRows.fields.length > 0 && (
        <Accordion type="multiple" value={expanded} onValueChange={setExpanded} className="gap-2">
          {shiftNeedRows.fields.map((row, index) => {
            const number = index + 1;
            return (
              <AccordionItem key={row.id} value={row.id} className="rounded-md border px-3">
                <ShiftNeedSummary department={department} name={`shiftNeeds.${index}`} number={number} />
                <AccordionContent className="flex flex-col gap-3 pt-1">
                  <FieldSet className="gap-3">
                    <FieldLegend className="sr-only">{t('shiftNeeds.day.shiftNeedLegend', { number })}</FieldLegend>
                    <ShiftNeedFields department={department} name={`shiftNeeds.${index}`} />
                  </FieldSet>
                  <Button
                    type="button"
                    variant="ghost"
                    className="self-start"
                    aria-label={t('shiftNeeds.day.removeLabel', { number })}
                    onClick={() => shiftNeedRows.remove(index)}
                  >
                    {t('shiftNeeds.day.remove')}
                  </Button>
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      )}
      {firstRole ? (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => shiftNeedRows.append(newShiftNeedFieldValues(firstRole.id))}
        >
          {t('shiftNeeds.day.add')}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">{t('shiftNeeds.form.noRoles')}</p>
      )}
    </FieldSet>
  );
}

function ShiftNeedSummary({
  department,
  name,
  number,
}: {
  department: DepartmentRef;
  name: ShiftNeedName;
  number: number;
}) {
  const { t } = useTranslation();
  const { control } = useFormContext<FormWithShiftNeeds>();
  const shiftNeed = dayShiftNeedOf(useWatch({ control, name }));
  const { roleName, times, headcount } = useShiftNeedText(department, shiftNeed);

  return (
    <AccordionTrigger
      aria-label={t('shiftNeeds.day.summaryLabel', { number, role: roleName, times, count: shiftNeed.headcount })}
      className="items-center py-2 font-normal hover:no-underline"
    >
      <span className="flex flex-1 flex-wrap items-baseline gap-x-3">
        <span className="font-medium">{roleName}</span>
        <span className="text-muted-foreground">{times}</span>
        <span className="text-muted-foreground">{headcount}</span>
      </span>
    </AccordionTrigger>
  );
}
