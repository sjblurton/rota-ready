import { apiErrorCode } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { InstallButton } from './install-button/install-button';
import { LastUpdatedNotice } from './last-updated-notice/last-updated-notice';
import { InstallCard } from './install-card/install-card';
import { RemovedShifts } from './removed-shifts/removed-shifts';
import { StaffLinkPageError } from '@/features/staff-links/components/staff-link-page-error/staff-link-page-error';
import { hasErrorCode } from '@/lib/api/api';
import { staffLinkPageQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import { StaffAppHead } from './staff-app-head/staff-app-head';
import { UpcomingShifts } from './upcoming-shifts/upcoming-shifts';
import { installOffer, useInstallOffer } from './use-install-offer/use-install-offer';

export function StaffLinkPage({ token }: { token: string }) {
  const { t } = useTranslation();
  const { data: page, error } = useSuspenseQuery(staffLinkPageQuery(token));
  const install = useInstallOffer(page.app.id);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function notNow() {
    install.dismiss();
    headingRef.current?.focus({ preventScroll: true });
  }

  if (hasErrorCode(error, apiErrorCode.not_found)) {
    return <StaffLinkPageError error={error} reset={() => undefined} />;
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <StaffAppHead app={page.app} />
      <div className="flex flex-col gap-2">
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
          {t('staffLink.page.greeting', { firstName: page.firstName })}
        </h1>
        <p className="text-muted-foreground">{t('staffLink.page.description', { venueName: page.venueName })}</p>
      </div>
      <LastUpdatedNotice token={token} onConfirmed={() => headingRef.current?.focus({ preventScroll: true })} />
      {install.offer === installOffer.card && <InstallCard app={page.app} onNotNow={notNow} />}
      <RemovedShifts token={token} />
      <section aria-labelledby="upcoming-shifts" className="flex flex-col gap-3">
        <h2 id="upcoming-shifts" className="font-semibold">
          {t('staffLink.page.shifts')}
        </h2>
        <UpcomingShifts token={token} />
      </section>
      {install.offer === installOffer.link && <InstallButton look="link" />}
    </main>
  );
}
