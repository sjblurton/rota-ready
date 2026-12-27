import { useSuspenseQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { PageMessage } from '@/components/page-message/page-message';
import { StaffLinkPage } from '../staff-link-page/staff-link-page';
import { staffAppTokenQuery } from '@/features/staff-links/queries/staff-link-queries/staff-link-queries';

export function StaffAppPage({ staffMemberId }: { staffMemberId: string }) {
  const { t } = useTranslation();
  const { data: token } = useSuspenseQuery(staffAppTokenQuery(staffMemberId));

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

  return <StaffLinkPage token={token} />;
}
