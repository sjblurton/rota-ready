import { apiErrorCode } from '@rota-ready/shared';
import { Link, useParams, type ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { Button } from '@/shadcn/components/ui/button';
import { hasErrorCode } from '@/lib/api/api';

export function RotaLoadError({ error }: ErrorComponentProps) {
  const { t } = useTranslation();
  const { venueId } = useParams({ from: '/_authenticated/venues/$venueId' });
  return (
    <PageLoadError
      error={error}
      otherWayForward={
        <Button variant={hasErrorCode(error, apiErrorCode.not_found) ? 'default' : 'outline'} asChild>
          <Link to="/venues/$venueId/rota" params={{ venueId }}>
            {t('rota.goToThisWeek')}
          </Link>
        </Button>
      }
    />
  );
}
