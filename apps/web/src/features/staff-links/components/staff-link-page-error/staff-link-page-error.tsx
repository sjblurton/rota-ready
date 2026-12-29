import { apiErrorCode } from '@rota-ready/shared';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { PageMessage } from '@/components/page-message/page-message';
import { hasErrorCode, isApiDown } from '@/lib/api/api';
import { useIsOnline } from '@/lib/use-is-online/use-is-online';

export function StaffLinkPageError({ error }: ErrorComponentProps) {
  const { t } = useTranslation();
  const isOnline = useIsOnline();

  if (hasErrorCode(error, apiErrorCode.not_found)) {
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

  if (!isOnline && isApiDown(error)) {
    return (
      <main data-page-api-status className="mx-auto max-w-md p-6">
        <PageMessage
          title={t('staffLink.page.neverLoadedTitle')}
          description={t('staffLink.page.neverLoadedDescription')}
          headingAs="h1"
        />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md p-6">
      <PageLoadError error={error} headingAs="h1" />
    </main>
  );
}
