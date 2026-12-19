import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { RemovedShifts } from './removed-shifts/removed-shifts';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { UpcomingShifts } from './upcoming-shifts/upcoming-shifts';

export function StaffLinkPage({ token }: { token: string }) {
  const { t } = useTranslation();
  const { data: page } = useSuspenseQuery(staffLinkPageQuery(token));

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">{t('staffLink.page.greeting', { firstName: page.firstName })}</h1>
        <p className="text-muted-foreground">{t('staffLink.page.description', { venueName: page.venueName })}</p>
      </div>
      <RemovedShifts token={token} />
      <section aria-labelledby="upcoming-shifts" className="flex flex-col gap-3">
        <h2 id="upcoming-shifts" className="font-semibold">
          {t('staffLink.page.shifts')}
        </h2>
        <UpcomingShifts token={token} />
      </section>
    </main>
  );
}
