import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { isApiDown } from '@/lib/api/api';
import { useTranslation } from 'react-i18next';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { PageMessage } from '@/components/page-message/page-message';
import { apiErrorMessage } from '@/i18n/api-error-message';

interface WholeRotaLoadErrorProps {
  error: unknown;
  onTryAgain: () => void;
}

export function WholeRotaLoadError({ error, onTryAgain }: WholeRotaLoadErrorProps) {
  const { t } = useTranslation();

  return (
    <div className="-mx-(--page-gutter) border-t px-(--page-gutter) py-6">
      {isApiDown(error) ? (
        <PageLoadError error={error} onTryAgain={onTryAgain} />
      ) : (
        <PageMessage title={t('staffLink.wholeRota.loadFailed')} description={apiErrorMessage(t, error)} headingAs="h2">
          <FullSizeButton onClick={onTryAgain}>{t('pageLoadError.tryAgain')}</FullSizeButton>
        </PageMessage>
      )}
    </div>
  );
}
