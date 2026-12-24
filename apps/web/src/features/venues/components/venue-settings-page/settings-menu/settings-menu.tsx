import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { DepartmentsPhoneList } from '@/features/departments/components/departments-phone-list/departments-phone-list';
import { ManagersPhoneList } from '@/features/managers/components/managers-phone-list/managers-phone-list';
import { OpeningHoursPhonePage } from '@/features/opening-hours/components/opening-hours-phone-page/opening-hours-phone-page';
import { SpecialDaysCard } from '@/features/special-days/components/special-days-card/special-days-card';
import { RolesPhoneList } from '@/features/staff-members/components/roles-phone-list/roles-phone-list';
import { ItemGroup } from '@/components/item-group/item-group';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';
import { RenameVenueForm } from '../rename-venue-form/rename-venue-form';
import { SettingsCardBody } from './settings-card-body/settings-card-body';
import { SettingsMenuLine } from './settings-menu-line/settings-menu-line';
import { useKeepShiftNeedsLoaded } from './use-keep-shift-needs-loaded/use-keep-shift-needs-loaded';
import { useSettingsSummaries } from './use-settings-summaries/use-settings-summaries';

export function SettingsMenu({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const summaries = useSettingsSummaries(venueId);
  useKeepShiftNeedsLoaded(venueId);
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));

  return (
    <div className="flex flex-col gap-4">
      <ItemGroup aria-label={t('venue.nav.settings')} layout="lines">
        <SettingsMenuLine heading={t('venue.name')} summary={summaries.venueName}>
          {(close) => <RenameVenueForm venueId={venueId} layout="dialog" onDone={close} />}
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
        <SettingsMenuLine heading={t('specialDays.cardTitle')} summary={summaries.specialDays}>
          {() => (
            <SettingsCardBody>
              <SpecialDaysCard venueId={venueId} />
            </SettingsCardBody>
          )}
        </SettingsMenuLine>
      </ItemGroup>
      <p className="text-sm text-muted-foreground">{t('venue.timeZoneValue', { timeZone: venue.timeZone })}</p>
    </div>
  );
}
