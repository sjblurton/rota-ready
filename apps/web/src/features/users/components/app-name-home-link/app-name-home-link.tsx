import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { BrandLogo } from '@/prototype-brand/prototype-brand-logos';
import { direction, useBrandSlug } from '@/prototype-brand/prototype-brand-store';

export function AppNameHomeLink() {
  const { t } = useTranslation();
  const slug = useBrandSlug();
  const brand = import.meta.env.DEV ? direction(slug) : undefined;

  return (
    <Link to="/" aria-label={t('app.homeLink')} className="flex shrink-0 items-center gap-2 font-medium">
      {brand ? (
        <BrandLogo slug={brand.slug} wordmarkClass={brand.wordmark} />
      ) : (
        <>
          <img src="/favicon.svg" alt="" className="size-6" />
          {t('app.name')}
        </>
      )}
    </Link>
  );
}
