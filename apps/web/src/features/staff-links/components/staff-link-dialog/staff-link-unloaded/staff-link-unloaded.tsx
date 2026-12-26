import type { StaffLink } from '@rota-ready/shared';
import type { UseQueryResult } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { Button } from '@/shadcn/components/ui/button';

export function StaffLinkUnloaded({ staffLink }: { staffLink: UseQueryResult<StaffLink> }) {
  const { t } = useTranslation();

  if (!staffLink.isError) {
    return <p className="text-sm text-muted-foreground">{t('loading.title')}</p>;
  }
  return (
    <>
      <p role="alert">{apiErrorMessage(t, staffLink.error)}</p>
      <Button variant="outline" size="sm" onClick={() => void staffLink.refetch()}>
        {t('staffLink.tryAgain')}
      </Button>
    </>
  );
}
