import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { useIsOnStaffPage } from './use-is-on-staff-page/use-is-on-staff-page';

declare module '@tanstack/react-router' {
  interface HistoryState {
    fromStaffPage?: boolean;
  }
}

export function AppFooter() {
  const { t } = useTranslation();
  const isOnStaffPage = useIsOnStaffPage();

  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-app items-center gap-4 px-6 py-4 text-sm text-muted-foreground sm:px-10">
        <Link to="/privacy" state={{ fromStaffPage: isOnStaffPage }} className="underline-offset-4 hover:underline">
          {t('privacy.link')}
        </Link>
      </div>
    </footer>
  );
}
