import { newShiftNeedFieldValues, type UsualDayForm } from '@rota-ready/shared';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Accordion } from '@/components/accordion/accordion';
import { AccordionContent } from '@/components/accordion-content/accordion-content';
import { AccordionItem } from '@/components/accordion-item/accordion-item';
import { Button } from '@/shadcn/components/ui/button';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldSet } from '@/components/field-set/field-set';
import type { DepartmentRef } from '@/features/departments/queries/department-queries/department-queries';
import { ShiftNeedFields } from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
import { useDepartmentRoles } from '@/features/shift-needs/hooks/use-department-roles/use-department-roles';
import { ShiftNeedSummary } from './shift-need-summary/shift-need-summary';
import { useExpandedShiftNeeds } from './use-expanded-shift-needs';

const phoneButton = 'h-11 w-full text-base font-semibold';

const buttonClasses = {
  compact: { add: 'self-start', remove: 'self-start' },
  card: { add: phoneButton, remove: phoneButton },
};

interface DayShiftNeedsFieldsProps {
  department: DepartmentRef;
  look?: keyof typeof buttonClasses;
}

export function DayShiftNeedsFields({ department, look = 'compact' }: DayShiftNeedsFieldsProps) {
  const { t } = useTranslation();
  const [firstRole] = useDepartmentRoles(department);
  const { control } = useFormContext<UsualDayForm>();
  const shiftNeedRows = useFieldArray({ control, name: 'shiftNeeds' });
  const { expanded, setExpanded } = useExpandedShiftNeeds(shiftNeedRows.fields);

  return (
    <FieldSet gap="small">
      <FieldLegend look="heading">{t('shiftNeeds.day.legend')}</FieldLegend>
      <FieldDescription>{t('shiftNeeds.day.description')}</FieldDescription>
      {shiftNeedRows.fields.length > 0 && (
        <Accordion type="multiple" value={expanded} onValueChange={setExpanded} layout="cards">
          {shiftNeedRows.fields.map((row, index) => {
            const number = index + 1;
            const shiftNeedRemoveProps = {
              className: buttonClasses[look].remove,
              'aria-label': t('shiftNeeds.day.removeLabel', { number }),
              onClick: () => shiftNeedRows.remove(index),
            };
            return (
              <AccordionItem key={row.id} value={row.id} look="card">
                <ShiftNeedSummary department={department} name={`shiftNeeds.${index}`} number={number} />
                <AccordionContent look="close-fields">
                  <FieldSet gap="small">
                    <FieldLegend look="hidden">{t('shiftNeeds.day.shiftNeedLegend', { number })}</FieldLegend>
                    <ShiftNeedFields department={department} name={`shiftNeeds.${index}`} />
                  </FieldSet>
                  {look === 'card' ? (
                    <DestructiveButton type="button" {...shiftNeedRemoveProps}>
                      {t('shiftNeeds.day.remove')}
                    </DestructiveButton>
                  ) : (
                    <Button type="button" {...shiftNeedRemoveProps} variant="ghost">
                      {t('shiftNeeds.day.remove')}
                    </Button>
                  )}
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
          className={buttonClasses[look].add}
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
