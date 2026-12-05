import { newShiftNeedFieldValues, type UsualDayForm } from '@rota-ready/shared';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldDescription, FieldLegend, FieldSet } from '@/components/ui/field';
import type { DepartmentRef } from '@/features/opening-hours/opening-hours-queries';
import { ShiftNeedFields, useDepartmentRoles } from '@/features/shift-needs/shift-need-fields';

export function DayShiftNeedsFields({ department }: { department: DepartmentRef }) {
  const { t } = useTranslation();
  const [firstRole] = useDepartmentRoles(department);
  const { control } = useFormContext<UsualDayForm>();
  const shiftNeedFields = useFieldArray({ control, name: 'shiftNeeds' });

  return (
    <FieldSet className="gap-3">
      <FieldLegend>{t('shiftNeeds.day.legend')}</FieldLegend>
      <FieldDescription>{t('shiftNeeds.day.description')}</FieldDescription>
      {shiftNeedFields.fields.map((field, index) => {
        const number = index + 1;
        return (
          <FieldSet key={field.id} className="gap-3 rounded-md border p-3">
            <FieldLegend variant="label">{t('shiftNeeds.day.shiftNeedLegend', { number })}</FieldLegend>
            <ShiftNeedFields department={department} name={`shiftNeeds.${index}`} />
            <Button
              type="button"
              variant="ghost"
              className="self-start"
              aria-label={t('shiftNeeds.day.removeLabel', { number })}
              onClick={() => shiftNeedFields.remove(index)}
            >
              {t('shiftNeeds.day.remove')}
            </Button>
          </FieldSet>
        );
      })}
      {firstRole ? (
        <Button
          type="button"
          variant="outline"
          className="self-start"
          onClick={() => shiftNeedFields.append(newShiftNeedFieldValues(firstRole.id))}
        >
          {t('shiftNeeds.day.add')}
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">{t('shiftNeeds.form.noRoles')}</p>
      )}
    </FieldSet>
  );
}
