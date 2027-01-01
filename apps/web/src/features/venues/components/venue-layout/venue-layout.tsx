import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shadcn/components/ui/tabs';
import { VenueHeading } from './venue-heading/venue-heading';
import { WeekAnnouncement } from '@/features/rota/components/week-announcement/week-announcement';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useVenueLayout, venueTab } from './use-venue-layout';

type VenueLayoutProps = { venueId: string; children: ReactNode };

export function VenueLayout({ venueId, children }: VenueLayoutProps) {
  const { t } = useTranslation();
  const { openTab } = useVenueLayout(venueId);
  const isPhone = usePhoneLayout();
  const heading = isPhone ? <WeekAnnouncement /> : <VenueHeading venueId={venueId} />;
  if (openTab === null) {
    return (
      <main className="mx-auto flex max-w-app flex-col gap-6 p-4 [--page-gutter:--spacing(4)] sm:p-10 sm:[--page-gutter:--spacing(10)]">
        {heading}
        {children}
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-app flex-col gap-1.5 p-6 pt-1.5 [--page-gutter:--spacing(6)] sm:p-10 sm:pt-1.5 sm:[--page-gutter:--spacing(10)] lg:gap-6 lg:pt-10">
      {heading}
      <Tabs value={openTab} activationMode="manual" className="relative">
        <TabsList
          aria-label={t('venue.nav.label')}
          className="max-lg:-mx-3 max-lg:w-auto max-lg:rounded-lg max-lg:group-data-horizontal/tabs:h-12.5 max-lg:*:text-base max-lg:*:text-foreground max-lg:*:data-active:font-semibold sm:max-lg:-mx-7"
        >
          <TabsTrigger value={venueTab.rota} asChild>
            <Link to="/venues/$venueId/rota" params={{ venueId }}>
              {t('venue.nav.rota')}
            </Link>
          </TabsTrigger>
          <TabsTrigger value={venueTab.settings} asChild>
            <Link to="/venues/$venueId" params={{ venueId }}>
              {t('venue.nav.settings')}
            </Link>
          </TabsTrigger>
          <TabsTrigger value={venueTab.staff} asChild>
            <Link to="/venues/$venueId/staff" params={{ venueId }}>
              {t('venue.nav.staff')}
            </Link>
          </TabsTrigger>
        </TabsList>
        <TabsContent value={openTab} className="text-base">
          {children}
        </TabsContent>
      </Tabs>
    </main>
  );
}
