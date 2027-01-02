import { apiErrorCode } from '@rota-ready/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { InstallButton } from './install-button/install-button';
import { InstallCard } from './install-card/install-card';
import { InvalidStaffLink } from '@/features/staff-links/components/invalid-staff-link/invalid-staff-link';
import { RemovedShifts } from './removed-shifts/removed-shifts';
import {
  HELD_PAGE_FRESH_FOR_MS,
  staffLinkPageQuery,
} from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import type { WholeRotaSearch } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';
import { StaffAppHead } from './staff-app-head/staff-app-head';
import { UpcomingShifts } from './upcoming-shifts/upcoming-shifts';
import { installOffer, useInstallOffer } from './use-install-offer/use-install-offer';
import { WholeRota } from './whole-rota/whole-rota';
import { hasErrorCode } from '@/lib/api/api';

interface StaffLinkPageProps {
  token: string;
  search: WholeRotaSearch;
}

export function StaffLinkPage({ token, search }: StaffLinkPageProps) {
  const { t } = useTranslation();
  const { data: page, error } = useSuspenseQuery({
    ...staffLinkPageQuery(token),
    staleTime: HELD_PAGE_FRESH_FOR_MS,
  });
  const install = useInstallOffer(page.app.id);
  const headingRef = useRef<HTMLHeadingElement>(null);

  function notNow() {
    install.dismiss();
    headingRef.current?.focus({ preventScroll: true });
  }

  if (hasErrorCode(error, apiErrorCode.not_found)) {
    return <InvalidStaffLink />;
  }

  if (search.rota && page.wholeRota) {
    return (
      <>
        <StaffAppHead app={page.app} />
        <WholeRota token={token} search={search} />
      </>
    );
  }

  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <StaffAppHead app={page.app} />
      <div className="flex flex-col gap-2">
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold outline-none">
          {t('staffLink.page.greeting', { firstName: page.firstName })}
        </h1>
        <p className="text-muted-foreground">
          {t('staffLink.page.description', {
            venueName: page.venueName,
            count: page.wholeRota?.departments.length ?? 1,
          })}
        </p>
      </div>
      {page.wholeRota && (
        <FullSizeButton asChild variant="outline">
          <Link to="." search={{ rota: true }}>
            {t('staffLink.wholeRota.button')}
          </Link>
        </FullSizeButton>
      )}
      {install.offer === installOffer.card && <InstallCard app={page.app} onNotNow={notNow} />}
      <RemovedShifts token={token} />
      <section aria-labelledby="upcoming-shifts" className="flex flex-col gap-3">
        <h2 id="upcoming-shifts" className="font-semibold">
          {t('staffLink.page.shifts')}
        </h2>
        <UpcomingShifts token={token} focusIfShiftGone={() => headingRef.current?.focus()} />
      </section>
      {install.offer === installOffer.link && <InstallButton look="link" />}
    </main>
  );
}
