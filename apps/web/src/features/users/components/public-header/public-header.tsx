import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { AppNameHomeLink } from '@/features/users/components/app-name-home-link/app-name-home-link';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

export function PublicHeader({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <header className="border-b">
      <div className="mx-auto flex max-w-app flex-wrap items-center justify-between gap-2 px-6 py-3 sm:px-10">
        <AppNameHomeLink />
        <nav className="ml-auto flex flex-wrap items-center justify-end gap-2 max-lg:gap-1">
          {loggedIn ? (
            <FullSizeButton
              asChild
              variant="outline"
              size="sm"
              className="max-lg:px-2 max-[22.5rem]:text-xs max-[22.5rem]:font-medium"
            >
              <Link to="/">{t('help.backToVenue')}</Link>
            </FullSizeButton>
          ) : (
            <>
              <FullSizeButton asChild variant="ghost" size="sm" className="max-lg:px-1">
                <Link to="/help">{t('help.link')}</Link>
              </FullSizeButton>
              <FullSizeButton asChild variant="ghost" size="sm" className="max-lg:px-1">
                <Link to="/login">{t('landing.logIn')}</Link>
              </FullSizeButton>
              <FullSizeButton asChild size="sm" className="max-lg:px-2.5">
                <Link to="/signup">{t('landing.signUp')}</Link>
              </FullSizeButton>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
