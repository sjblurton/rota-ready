import { formatLocalDate, specialDayOn, type BankHoliday, type SpecialDay } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';
import { DateSpecialDayDialog } from '@/features/special-days/components/date-special-day-dialog/date-special-day-dialog';

type BankHolidayPhoneRowProps = {
  venueId: string;
  bankHoliday: BankHoliday;
  specialDays: SpecialDay[];
  disabled: boolean;
};

export function BankHolidayPhoneRow({ venueId, bankHoliday, specialDays, disabled }: BankHolidayPhoneRowProps) {
  const { t } = useTranslation();
  const { date, title } = bankHoliday;
  const isSet = !!specialDayOn(date, specialDays);

  return (
    <Item role="listitem" layout="page-row">
      <DateSpecialDayDialog venueId={venueId} date={date} bankHoliday={bankHoliday}>
        <PageRowButton
          heading={formatLocalDate(date, { withYear: true })}
          summary={isSet ? t('bankHolidays.onPhone.specialDaySet', { title }) : title}
          disabled={disabled}
        />
      </DateSpecialDayDialog>
    </Item>
  );
}
