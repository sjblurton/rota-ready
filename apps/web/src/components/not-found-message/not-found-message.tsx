import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/shadcn/components/ui/alert';
import { Button } from '@/shadcn/components/ui/button';

export function NotFoundMessage({ otherWayForward }: { otherWayForward?: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-start gap-4">
      <Alert variant="destructive">
        <AlertDescription>{t('errors.notFound')}</AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-2">
        {otherWayForward}
        <Button variant="outline" size="sm" asChild>
          <Link to="/">{t('notFound.goHome')}</Link>
        </Button>
      </div>
    </div>
  );
}
