import { memberRole } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link, useMatchRoute } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shadcn/components/ui/tabs';
import { WeekAnnouncement } from '@/features/rota/components/week-announcement/week-announcement';
import { venueQuery } from '@/features/venues/queries/venue-queries/venue-queries';

type VenueLayoutProps = { venueId: string; children: ReactNode };

export function VenueLayout({ venueId, children }: VenueLayoutProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
  const matchRoute = useMatchRoute();
  const onRotaPage = matchRoute({
    to: '/venues/$venueId/rota',
    params: { venueId },
    fuzzy: true,
  });
  const onStaffPage = matchRoute({ to: '/venues/$venueId/staff', params: { venueId } });
  let tab = 'settings';
  if (onRotaPage) {
    tab = 'rota';
  } else if (onStaffPage) {
    tab = 'staff';
  }

  const heading = (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold">{venue.name}</h1>
      <p className="text-sm text-muted-foreground">{t('venue.timeZoneValue', { timeZone: venue.timeZone })}</p>
      <WeekAnnouncement />
    </div>
  );

  if (venue.memberRole === memberRole.manager) {
    return (
      <main className="mx-auto flex max-w-app flex-col gap-6 p-4 sm:p-10">
        {heading}
        {children}
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-app flex-col gap-6 p-6 sm:p-10">
      {heading}
      <Tabs value={tab} activationMode="manual" className="relative">
        <TabsList aria-label={t('venue.nav.label')}>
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
