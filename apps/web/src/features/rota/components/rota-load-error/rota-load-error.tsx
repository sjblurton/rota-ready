import { apiErrorCode } from '@rota-ready/shared';
import { Link, useParams, type ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { hasErrorCode } from '@/lib/api/api';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

export function RotaLoadError({ error }: ErrorComponentProps) {
  const { t } = useTranslation();
  const { venueId } = useParams({ from: '/_authenticated/venues/$venueId' });
  return (
    <PageLoadError
      error={error}
      otherWayForward={
        <FullSizeButton variant={hasErrorCode(error, apiErrorCode.not_found) ? 'default' : 'outline'} asChild>
          <Link to="/venues/$venueId/rota" params={{ venueId }}>
            {t('rota.goToThisWeek')}
          </Link>
        </FullSizeButton>
      }
    />
  );
}
