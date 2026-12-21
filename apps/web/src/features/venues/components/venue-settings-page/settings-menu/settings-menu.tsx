import { useTranslation } from 'react-i18next';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { BankHolidaysSection } from '@/features/bank-holidays/components/bank-holidays-section/bank-holidays-section';
import { DepartmentsPhoneList } from '@/features/departments/components/departments-phone-list/departments-phone-list';
import { ManagersCard } from '@/features/managers/components/managers-card/managers-card';
import { UsualWeekCard } from '@/features/opening-hours/components/usual-week-card/usual-week-card';
import { SpecialDaysCard } from '@/features/special-days/components/special-days-card/special-days-card';
import { RolesCard } from '@/features/staff-members/components/roles-card/roles-card';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { RenameVenueForm } from '../rename-venue-form/rename-venue-form';
import { SettingsMenuLine } from './settings-menu-line/settings-menu-line';
import { useSettingsSummaries } from './use-settings-summaries/use-settings-summaries';

export function SettingsMenu({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const summaries = useSettingsSummaries(venueId);

  return (
    <div className="flex flex-col gap-4">
      <PageHelpLink task="set-up-your-venue" />
      <ItemGroup aria-label={t('venue.nav.settings')} className="gap-0 divide-y border-y">
        <SettingsMenuLine heading={t('venue.name')} summary={summaries.venueName}>
          {(close) => <RenameVenueForm venueId={venueId} layout="dialog" onDone={close} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('departments.card.title')} summary={summaries.departments}>
          {() => <DepartmentsPhoneList venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('roles.card.title')} summary={summaries.roles}>
          {() => <RolesCard venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('managers.card.title')} summary={summaries.managers}>
          {() => <ManagersCard venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('settings.onPhone.openingHours')} summary={summaries.openingHours}>
          {() => <UsualWeekCard venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('specialDays.title')} summary={summaries.specialDays}>
          {() => <SpecialDaysCard venueId={venueId} />}
        </SettingsMenuLine>
        <SettingsMenuLine heading={t('bankHolidays.title')} summary={summaries.bankHolidays}>
          {() => <BankHolidaysSection venueId={venueId} />}
        </SettingsMenuLine>
      </ItemGroup>
    </div>
  );
}
