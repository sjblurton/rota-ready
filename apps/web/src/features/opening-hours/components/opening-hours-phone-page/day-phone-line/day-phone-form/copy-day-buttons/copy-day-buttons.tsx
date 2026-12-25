import { WEEKDAYS, type UsualDayForm, type Weekday } from '@rota-ready/shared';
import { useController, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldDescription } from '@/components/field-description/field-description';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldSet } from '@/components/field-set/field-set';

type CopyDayButtonsProps = { weekday: Weekday; withShiftNeeds: boolean };

export function CopyDayButtons({ weekday, withShiftNeeds }: CopyDayButtonsProps) {
  const { t } = useTranslation();
  const { control } = useFormContext<UsualDayForm>();
  const copyTo = useController({ control, name: 'copyTo' });
  const chosen = copyTo.field.value;

  function toggle(other: Weekday, isChecked: boolean) {
    copyTo.field.onChange(isChecked ? [...chosen, other] : chosen.filter((day) => day !== other));
  }

  return (
    <FieldSet gap="smaller">
      <FieldLegend look="strong">{t('openingHours.edit.copyTo')}</FieldLegend>
      <FieldDescription>
        {t(
          withShiftNeeds
            ? 'openingHours.onPhone.copyDescriptionWithShiftNeeds'
            : 'openingHours.onPhone.copyDescription',
        )}
      </FieldDescription>
      <div className="grid grid-cols-4 gap-2">
        {WEEKDAYS.filter((other) => other !== weekday).map((other) => (
          <label key={other} className="relative flex min-h-11 min-w-0">
            <input
              type="checkbox"
              className="peer absolute inset-0 appearance-none"
              aria-label={t(`openingHours.weekday.${other}`)}
              checked={chosen.includes(other)}
              onChange={(event) => toggle(other, event.target.checked)}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none relative flex flex-1 items-center justify-center rounded-lg border border-input font-medium peer-checked:border-primary peer-checked:bg-primary/10 peer-checked:font-bold peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
            >
              {t(`openingHours.weekdayShort.${other}`)}
            </span>
          </label>
        ))}
      </div>
    </FieldSet>
  );
}
