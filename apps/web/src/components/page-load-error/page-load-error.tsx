import { apiErrorCode } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NotFoundMessage } from '@/components/not-found-message/not-found-message';
import { PageMessage, type PageMessageHeading } from '@/components/page-message/page-message';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { hasErrorCode, isApiDown } from '@/lib/api/api';
import { useTryAgain } from './use-try-again/use-try-again';
import { apiOutage, useApiStatus } from '@/lib/api-status/api-status';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

type PageLoadErrorProps = {
  error: unknown;
  headingAs?: PageMessageHeading;
  otherWayForward?: ReactNode;
  onTryAgain?: () => void;
};

export function PageLoadError({ error, headingAs = 'h2', otherWayForward, onTryAgain }: PageLoadErrorProps) {
  const { t } = useTranslation();
  const reloadRoute = useTryAgain();
  const { outage } = useApiStatus();

  if (hasErrorCode(error, apiErrorCode.not_found)) {
    return <NotFoundMessage headingAs={headingAs} otherWayForward={otherWayForward} />;
  }

  const isOffline = outage === apiOutage.offline;
  if (!isOffline && isApiDown(error)) {
    return <p className="text-sm text-muted-foreground">{t('pageLoadError.waitingForApi')}</p>;
  }

  return (
    <PageMessage
      title={t('pageLoadError.title')}
      description={isOffline ? t('pageLoadError.offline') : apiErrorMessage(t, error)}
      headingAs={headingAs}
    >
      <FullSizeButton onClick={onTryAgain ?? ((event) => void reloadRoute(event))}>
        {t('pageLoadError.tryAgain')}
      </FullSizeButton>
      {otherWayForward}
    </PageMessage>
  );
}
