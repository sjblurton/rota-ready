import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function AppNameHomeLink() {
  const { t } = useTranslation();

  return (
    <Link to="/" aria-label={t('app.homeLink')} className="flex shrink-0 items-center gap-2 font-medium">
      <img src="/favicon.svg" alt="" className="size-6" />
      {t('app.name')}
    </Link>
  );
}
