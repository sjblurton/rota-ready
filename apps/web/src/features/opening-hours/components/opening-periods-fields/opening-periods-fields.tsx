import { OPENING_PERIODS_PER_DAY_LIMIT } from '@rota-ready/shared';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { usePhoneLayout } from '@/hooks/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { OpeningPeriodFields } from './opening-period-fields/opening-period-fields';
import type { OpeningPeriodsForm, PeriodsName } from './opening-periods-form';

export function OpeningPeriodsFields({ name = 'periods' }: { name?: PeriodsName }) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { control } = useFormContext<OpeningPeriodsForm>();
  const periodFields = useFieldArray({ control, name });

  return (
    <>
      {periodFields.fields.map((field, index) => (
        <OpeningPeriodFields key={field.id} name={name} index={index} onRemove={() => periodFields.remove(index)} />
      ))}
      <Button
        type="button"
        variant="outline"
        className={isPhone ? 'min-h-12 w-full' : 'self-start'}
        disabled={periodFields.fields.length >= OPENING_PERIODS_PER_DAY_LIMIT}
        onClick={() => periodFields.append({ opensAt: '', closesAt: '' })}
      >
        {t('openingHours.edit.addPeriod')}
      </Button>
    </>
  );
}
