import { apiErrorCode } from '@rota-ready/shared';
import { Link, useParams, type ErrorComponentProps } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { PageLoadError } from '@/components/page-load-error/page-load-error';
import { hasErrorCode } from '@/lib/api/api';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { ManagersDepartmentLinks } from './managers-department-links/managers-department-links';

export function RotaLoadError({ error }: ErrorComponentProps) {
  const { t } = useTranslation();
  const { venueId } = useParams({ from: '/_authenticated/venues/$venueId' });
  const isNotFound = hasErrorCode(error, apiErrorCode.not_found);
  return (
    <PageLoadError
      error={error}
      otherWayForward={
        <>
          {isNotFound && <ManagersDepartmentLinks venueId={venueId} />}
          <FullSizeButton variant={isNotFound ? 'default' : 'outline'} asChild>
            <Link to="/venues/$venueId/rota" params={{ venueId }}>
              {t('rota.goToThisWeek')}
            </Link>
          </FullSizeButton>
        </>
      }
    />
  );
}
