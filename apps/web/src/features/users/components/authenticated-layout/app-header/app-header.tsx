import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { AppNameHomeLink } from '@/features/users/components/app-name-home-link/app-name-home-link';
import { OperatorLink } from './operator-link/operator-link';
import { UpgradeToProDialog } from '@/features/plans/components/upgrade-to-pro-dialog/upgrade-to-pro-dialog';

interface AppHeaderProps {
  email?: string | undefined;
  onLogOut: () => void;
}

export function AppHeader({ email, onLogOut }: AppHeaderProps) {
  const { t } = useTranslation();

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-app items-center justify-between gap-x-4 px-6 py-3 sm:px-10">
        <AppNameHomeLink />
        <div className="flex min-w-0 flex-wrap items-center sm:flex-nowrap justify-end gap-x-2 sm:gap-x-3">
          {email && <span className="truncate text-sm text-muted-foreground">{email}</span>}
          <OperatorLink />
          <Button asChild variant="ghost" size="sm">
            <Link to="/help">{t('help.link')}</Link>
          </Button>
          <UpgradeToProDialog loggedIn />
          <Button variant="outline" size="sm" onClick={onLogOut}>
            {t('auth.logOut')}
          </Button>
        </div>
      </div>
    </header>
  );
}
