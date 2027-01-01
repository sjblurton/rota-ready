import { useTranslation } from 'react-i18next';
import { PageHelpLink } from '@/features/help/components/page-help-link/page-help-link';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { DepartmentsCard } from '@/features/departments/components/departments-card/departments-card';
import { ManagersCard } from '@/features/managers/components/managers-card/managers-card';
import { UsualWeekCard } from '@/features/opening-hours/components/usual-week-card/usual-week-card';
import { SpecialDaysCard } from '@/features/special-days/components/special-days-card/special-days-card';
import { RolesCard } from '@/features/staff-members/components/roles-card/roles-card';
import { RenameVenueForm } from '../rename-venue-form/rename-venue-form';
import { StaffAppForm } from '../staff-app-form/staff-app-form';

export function SettingsOnComputer({ venueId }: { venueId: string }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <PageHelpLink task="set-up-your-venue" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{t('venue.rename.title')}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <RenameVenueForm venueId={venueId} layout="card" />
            </CardContent>
          </Card>
          <DepartmentsCard venueId={venueId} />
        </div>
        <div className="flex flex-col gap-6 lg:col-span-2">
          <RolesCard venueId={venueId} />
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>{t('venue.staffApp.title')}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <StaffAppForm venueId={venueId} layout="card" />
            </CardContent>
          </Card>
        </div>
      </div>
      <ManagersCard venueId={venueId} />
      <UsualWeekCard venueId={venueId} />
      <SpecialDaysCard venueId={venueId} />
    </div>
  );
}
