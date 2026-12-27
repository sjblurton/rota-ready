import { useTranslation } from 'react-i18next';
import { PageMessage } from '@/components/page-message/page-message';
import { StaffLinkPage } from '../staff-link-page/staff-link-page';

export function StaffAppPage({ token }: { token: string | null }) {
  const { t } = useTranslation();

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
