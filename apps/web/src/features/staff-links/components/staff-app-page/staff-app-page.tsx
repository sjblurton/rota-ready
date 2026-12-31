import { useSuspenseQuery } from '@tanstack/react-query';
import { CatchBoundary, useMatch } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageMessage } from '@/components/page-message/page-message';
import { reportCrash } from '@/lib/error-reporting/error-reporting';
import { StaffLinkPageError } from '../staff-link-page-error/staff-link-page-error';
import { StaffLinkPage } from '../staff-link-page/staff-link-page';
import { staffAppTokenQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';
import type { WholeRotaSearch } from '@/features/staff-links/schemas/whole-rota-search-schema/whole-rota-search-schema';

interface StaffAppPageProps {
  staffMemberId: string;
  search: WholeRotaSearch;
}

export function StaffAppPage({ staffMemberId, search }: StaffAppPageProps) {
  const { t } = useTranslation();
  const { data: token } = useSuspenseQuery(staffAppTokenQuery(staffMemberId));
  const loadedAt = useMatch({ strict: false, select: (match) => match.updatedAt });

  if (!token) {
    return (
      <main className="mx-auto max-w-md p-6">
        <PageMessage
          title={t('staffLink.install.forgottenTitle')}
          description={t('staffLink.install.forgottenDescription')}
          headingAs="h1"
        />
      </main>
    );
  }

  return (
    <CatchBoundary getResetKey={() => `${loadedAt} ${token}`} errorComponent={StaffLinkPageError} onCatch={reportCrash}>
      <StaffLinkPage token={token} search={search} />
    </CatchBoundary>
  );
}
