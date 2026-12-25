import { WEEKDAYS } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { ItemGroup } from '@/components/item-group/item-group';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { CloseDownPhoneLine } from './close-down-phone-line/close-down-phone-line';
import { DayPhoneLine } from './day-phone-line/day-phone-line';
import { useOpeningHoursPhonePage } from './use-opening-hours-phone-page';

export function OpeningHoursPhonePage({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const id = useId();
  const { departments, shown, hasShiftNeeds, choose } = useOpeningHoursPhonePage(venueId);

  if (!shown) {
    return null;
  }

  const department = { venueId, departmentId: shown.id };
  const departmentInTitle = departments.length > 1 ? shown.name : null;

  return (
    <DialogBody>
      {departments.length > 1 && (
        <Field>
          <FieldLabel htmlFor={id}>{t('openingHours.onPhone.department')}</FieldLabel>
          <NativeSelect id={id} look="full-tall" value={shown.id} onChange={(event) => choose(event.target.value)}>
            {departments.map(({ id: departmentId, name }) => (
              <NativeSelectOption key={departmentId} value={departmentId}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}
      <ItemGroup aria-label={t('settings.onPhone.openingHours')} layout="page-rows">
        {WEEKDAYS.map((weekday) => (
          <DayPhoneLine
            key={`${shown.id}-${weekday}`}
            department={department}
            departmentName={departmentInTitle}
            weekday={weekday}
            hasShiftNeeds={hasShiftNeeds}
          />
        ))}
        <CloseDownPhoneLine key={shown.id} venueId={venueId} department={shown} />
      </ItemGroup>
    </DialogBody>
  );
}
