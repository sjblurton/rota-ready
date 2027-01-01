import { memberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useMatchRoute } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shadcn/components/ui/tabs';
import { VenueHeading } from './venue-heading/venue-heading';
import { WeekAnnouncement } from '@/features/rota/components/week-announcement/week-announcement';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

type VenueLayoutProps = { venueId: string; children: ReactNode };

type OpenTabArguments = { isOnRotaPage: boolean; isOnStaffPage: boolean };

function openTab({ isOnRotaPage, isOnStaffPage }: OpenTabArguments) {
  if (isOnRotaPage) {
    return 'rota';
  }
  if (isOnStaffPage) {
    return 'staff';
  }
  return 'settings';
}

export function VenueLayout({ venueId, children }: VenueLayoutProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const matchRoute = useMatchRoute();
  const isPhone = usePhoneLayout();
  const heading = isPhone ? <WeekAnnouncement /> : <VenueHeading venueId={venueId} />;
  if (venue.memberRole === memberRole.manager) {
    return (
      <main className="mx-auto flex max-w-app flex-col gap-6 p-4 [--page-gutter:--spacing(4)] sm:p-10 sm:[--page-gutter:--spacing(10)]">
        {heading}
        {children}
      </main>
    );
  }

  const rotaPageMatch = matchRoute({
    to: '/venues/$venueId/rota',
    params: { venueId },
    fuzzy: true,
  });
  const staffPageMatch = matchRoute({ to: '/venues/$venueId/staff', params: { venueId } });
  const tab = openTab({ isOnRotaPage: Boolean(rotaPageMatch), isOnStaffPage: Boolean(staffPageMatch) });

  return (
    <main className="mx-auto flex max-w-app flex-col gap-1.5 p-6 pt-1.5 [--page-gutter:--spacing(6)] sm:p-10 sm:pt-1.5 sm:[--page-gutter:--spacing(10)] lg:gap-6 lg:pt-10">
      {heading}
      <Tabs value={tab} activationMode="manual" className="relative">
        <TabsList
          aria-label={t('venue.nav.label')}
          className="max-lg:-mx-3 max-lg:w-auto max-lg:rounded-lg max-lg:group-data-horizontal/tabs:h-12.5 max-lg:*:text-base max-lg:*:text-foreground max-lg:*:data-active:font-semibold sm:max-lg:-mx-7"
        >
          <TabsTrigger value="rota" asChild>
            <Link to="/venues/$venueId/rota" params={{ venueId }}>
              {t('venue.nav.rota')}
            </Link>
          </TabsTrigger>
          <TabsTrigger value="settings" asChild>
            <Link to="/venues/$venueId" params={{ venueId }}>
              {t('venue.nav.settings')}
            </Link>
          </TabsTrigger>
          <TabsTrigger value="staff" asChild>
            <Link to="/venues/$venueId/staff" params={{ venueId }}>
              {t('venue.nav.staff')}
            </Link>
          </TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="text-base">
          {children}
        </TabsContent>
      </Tabs>
    </main>
  );
}
