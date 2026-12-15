import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function AppFooter() {
  const { t } = useTranslation();

  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-app items-center gap-4 px-6 py-4 text-sm text-muted-foreground sm:px-10">
        <Link to="/privacy" className="underline-offset-4 hover:underline">
          {t('privacy.link')}
        </Link>
      </div>
    </footer>
  );
}
