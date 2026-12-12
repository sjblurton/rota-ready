import { apiErrorCode } from '@rota-ready/shared';
import { useRouter } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NotFoundMessage } from '@/components/not-found-message/not-found-message';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';
import { apiErrorMessage } from '@/i18n/api-error-message';
import { hasErrorCode, isApiDown } from '@/lib/api/api';

type PageLoadErrorProps = {
  error: unknown;
  otherWayForward?: ReactNode;
};

export function PageLoadError({ error, otherWayForward }: PageLoadErrorProps) {
  const { t } = useTranslation();
  const router = useRouter();

  if (hasErrorCode(error, apiErrorCode.not_found)) {
    return <NotFoundMessage otherWayForward={otherWayForward} />;
  }

  if (isApiDown(error)) {
    return <p className="text-sm text-muted-foreground">{t('pageLoadError.waitingForApi')}</p>;
  }

  return (
    <div className="flex flex-col items-start gap-4">
      <Alert variant="destructive">
        <AlertDescription>{apiErrorMessage(t, error)}</AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => void router.invalidate()}>
          {t('pageLoadError.tryAgain')}
        </Button>
        {otherWayForward}
      </div>
    </div>
  );
}
