import { useTranslation } from 'react-i18next';
import { PageMessage } from '@/components/page-message/page-message';

export function InvalidStaffLink() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto max-w-md p-6">
      <PageMessage
        title={t('staffLink.page.invalidTitle')}
        description={t('staffLink.page.invalidDescription')}
        headingAs="h1"
      />
    </main>
  );
}
