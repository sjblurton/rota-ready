import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/back-button/back-button';
import { useIsFromStaffPage } from '@/lib/use-is-from-staff-page/use-is-from-staff-page';
import { useIsOnStaffPage } from './use-is-on-staff-page/use-is-on-staff-page';

export function AppFooter() {
  const { t } = useTranslation();
  const isOnStaffPage = useIsOnStaffPage();
  const isFromStaffPage = useIsFromStaffPage();

  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-app items-center gap-4 px-6 py-4 text-sm text-muted-foreground sm:px-10">
        {isFromStaffPage ? (
          <BackButton />
        ) : (
          <Link to="/privacy" state={{ fromStaffPage: isOnStaffPage }} className="underline-offset-4 hover:underline">
            {t('privacy.link')}
          </Link>
        )}
      </div>
    </footer>
  );
}
