import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { AppNameHomeLink } from '@/features/users/components/app-name-home-link/app-name-home-link';

export function PublicHeader({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-app flex-wrap items-center justify-between gap-2 px-6 py-3 sm:px-10">
        <AppNameHomeLink />
        <nav className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {loggedIn ? (
            <Button asChild variant="outline" size="sm">
              <Link to="/">{t('help.backToVenue')}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost" size="sm">
                <Link to="/help">{t('help.link')}</Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/login">{t('landing.logIn')}</Link>
              </Button>
              <Button asChild size="sm" className="max-lg:min-h-11">
                <Link to="/signup">{t('landing.signUp')}</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
