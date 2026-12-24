import { OPENING_PERIODS_PER_DAY_LIMIT } from '@rota-ready/shared';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { OpeningPeriodFields } from './opening-period-fields/opening-period-fields';
import type { OpeningPeriodsForm, OpeningPeriodsLook, PeriodsName } from './opening-periods-form';

interface OpeningPeriodsFieldsProps {
  name?: PeriodsName;
  look?: OpeningPeriodsLook;
}

export function OpeningPeriodsFields({ name = 'periods', look = 'compact' }: OpeningPeriodsFieldsProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const periodFields = useFieldArray({ control, name });

  return (
    <>
      {periodFields.fields.map((field, index) => (
        <OpeningPeriodFields
          key={field.id}
          name={name}
          index={index}
          look={look}
          onRemove={() => periodFields.remove(index)}
        />
      ))}
      <Button
        type="button"
        variant="outline"
        className={look === 'card' ? 'h-11 w-full text-base font-semibold' : 'self-start'}
        disabled={periodFields.fields.length >= OPENING_PERIODS_PER_DAY_LIMIT}
        onClick={() => periodFields.append({ opensAt: '', closesAt: '' })}
      >
        {t('openingHours.edit.addPeriod')}
      </Button>
    </>
  );
}
