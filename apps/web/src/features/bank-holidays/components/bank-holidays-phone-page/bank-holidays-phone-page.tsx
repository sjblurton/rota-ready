import { bankHolidayAreaSchema } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { ItemGroup } from '@/components/item-group/item-group';
import { NativeSelect } from '@/components/native-select/native-select';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { Button } from '@/shadcn/components/ui/button';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { BankHolidayPhoneRow } from './bank-holiday-phone-row/bank-holiday-phone-row';
import { useChooseBankHolidayArea } from './use-choose-bank-holiday-area';

type BankHolidaysPhonePageProps = {
  venueId: string;
  onDone: () => void;
};

export function BankHolidaysPhonePage({ venueId, onDone }: BankHolidaysPhonePageProps) {
  const { t } = useTranslation();
  const id = useId();
  const { upcoming, area, isSaving, chooseArea } = useChooseBankHolidayArea(venueId);
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));

  return (
    <>
      <DialogBody>
        <Field>
          <FieldLabel htmlFor={id}>{t('bankHolidays.area')}</FieldLabel>
          <NativeSelect
            id={id}
            look="full-tall"
            aria-describedby={`${id}-description`}
            value={area}
            onChange={(event) => chooseArea(event.target.value)}
          >
            {bankHolidayAreaSchema.options.map((option) => (
              <NativeSelectOption key={option} value={option}>
                {t(`bankHolidays.areas.${option}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {t('bankHolidays.onPhone.description')}
        </p>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('bankHolidays.unavailable')}</p>
        ) : (
          <ItemGroup aria-label={t('bankHolidays.upcoming')} layout="page-rows">
            {upcoming.map((bankHoliday) => (
              <BankHolidayPhoneRow
                key={bankHoliday.date}
                venueId={venueId}
                bankHoliday={bankHoliday}
                specialDays={specialDays}
                disabled={isSaving}
              />
            ))}
          </ItemGroup>
        )}
      </DialogBody>
      <DialogFooter>
        <Button type="button" onClick={onDone}>
          {t('bankHolidays.onPhone.done')}
        </Button>
      </DialogFooter>
    </>
  );
}
