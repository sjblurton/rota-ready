import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { ItemGroup } from '@/components/item-group/item-group';
import { BankHolidaysSection } from '@/features/bank-holidays/components/bank-holidays-section/bank-holidays-section';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { specialDaysQuery } from '@/features/special-days/queries/special-day-queries/special-day-queries';
import { AddSpecialDayPhoneDialog } from './add-special-day-phone-dialog/add-special-day-phone-dialog';
import { SpecialDayPhoneLine } from './special-day-phone-line/special-day-phone-line';

export function SpecialDaysPhonePage({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: specialDays } = useSuspenseQuery(specialDaysQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));

  return (
    <>
      <DialogBody>
        {specialDays.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('specialDays.empty')}</p>
        ) : (
          <ItemGroup aria-label={t('specialDays.title')} layout="top-page-rows">
            {specialDays.map((specialDay) => (
              <SpecialDayPhoneLine
                key={specialDay.id}
                venueId={venueId}
                specialDay={specialDay}
                departments={departments}
              />
            ))}
          </ItemGroup>
        )}
        <BankHolidaysSection venueId={venueId} />
      </DialogBody>
      <DialogFooter>
        <AddSpecialDayPhoneDialog venueId={venueId} />
      </DialogFooter>
    </>
  );
}
