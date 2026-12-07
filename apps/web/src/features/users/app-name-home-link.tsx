import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function AppNameHomeLink() {
  const { t } = useTranslation();

  return (
    <Link to="/" aria-label={t('app.homeLink')} className="shrink-0 font-medium">
      {t('app.name')}
    </Link>
  );
}
