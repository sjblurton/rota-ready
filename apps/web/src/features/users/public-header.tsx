import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';

export function PublicHeader({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-app items-center justify-between gap-4 px-6 py-3 sm:px-10">
        <Link to="/" className="font-medium">
          {t('app.name')}
        </Link>
        <nav className="flex items-center gap-2">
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
              <Button asChild size="sm">
                <Link to="/signup">{t('landing.signUp')}</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
