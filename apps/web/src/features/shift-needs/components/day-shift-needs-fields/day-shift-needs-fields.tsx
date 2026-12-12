import { newShiftNeedFieldValues, type UsualDayForm } from '@rota-ready/shared';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Accordion, AccordionContent, AccordionItem } from '@/shadcn/components/ui/accordion';
import { Button } from '@/shadcn/components/ui/button';
import { FieldDescription, FieldLegend, FieldSet } from '@/shadcn/components/ui/field';
import type { DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import { ShiftNeedFields } from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
import { useDepartmentRoles } from '@/features/shift-needs/hooks/use-department-roles/use-department-roles';
import { ShiftNeedSummary } from './shift-need-summary/shift-need-summary';
import { useExpandedShiftNeeds } from './use-expanded-shift-needs';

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
