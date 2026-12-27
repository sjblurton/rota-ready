import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { BankHolidaysPhonePage } from '@/features/bank-holidays/components/bank-holidays-phone-page/bank-holidays-phone-page';
import { DepartmentsPhoneList } from '@/features/departments/components/departments-phone-list/departments-phone-list';
import { ManagersPhoneList } from '@/features/managers/components/managers-phone-list/managers-phone-list';
import { OpeningHoursPhonePage } from '@/features/opening-hours/components/opening-hours-phone-page/opening-hours-phone-page';
import { SpecialDaysPhonePage } from '@/features/special-days/components/special-days-phone-page/special-days-phone-page';
import { RolesPhoneList } from '@/features/staff-members/components/roles-phone-list/roles-phone-list';
import { ItemGroup } from '@/components/item-group/item-group';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { RenameVenueForm } from '../rename-venue-form/rename-venue-form';
import { StaffAppForm } from '../staff-app-form/staff-app-form';
import { SettingsMenuLine } from './settings-menu-line/settings-menu-line';
import { useKeepListsLoaded } from './use-keep-lists-loaded/use-keep-lists-loaded';
import { useSettingsSummaries } from './use-settings-summaries/use-settings-summaries';

export function SettingsMenu({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const summaries = useSettingsSummaries(venueId);
  useKeepListsLoaded(venueId);
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

  return (
    <div className="flex flex-col gap-4">
      <ItemGroup aria-label={t('venue.nav.settings')} layout="gutter-rows">
        <SettingsMenuLine heading={t('venue.name')} summary={summaries.venueName}>
          {(close) => <RenameVenueForm venueId={venueId} layout="dialog" onDone={close} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('venue.staffApp.title')} summary={summaries.staffApp}>
          {(close) => <StaffAppForm venueId={venueId} layout="dialog" onDone={close} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('departments.card.title')} summary={summaries.departments}>
          {() => <DepartmentsPhoneList venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('roles.card.title')} summary={summaries.roles}>
          {() => <RolesPhoneList venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('managers.card.title')} summary={summaries.managers}>
          {() => <ManagersPhoneList venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('settings.onPhone.openingHours')} summary={summaries.openingHours}>
          {() => <OpeningHoursPhonePage venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('specialDays.title')} summary={summaries.specialDays}>
          {() => <SpecialDaysPhonePage venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('bankHolidays.title')} summary={summaries.bankHolidays}>
          {(close) => <BankHolidaysPhonePage venueId={venueId} onDone={close} />}
        </SettingsMenuLine>
      </ItemGroup>
      <p className="-mx-(--page-gutter) px-3.5 text-sm text-muted-foreground">
        {t('venue.timeZoneValue', { timeZone: venue.timeZone })}
      </p>
    </div>
  );
}
