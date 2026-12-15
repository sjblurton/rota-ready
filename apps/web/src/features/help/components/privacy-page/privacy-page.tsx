import { DATA_RETENTION_DAYS } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { RecordedEvents } from './recorded-events/recorded-events';
import { PublicHeader } from '@/features/users/components/public-header/public-header';

export function PrivacyPage({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <>
      <PublicHeader loggedIn={loggedIn} />
      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-10 sm:px-10 sm:py-16">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('privacy.title')}</h1>
          <p className="text-lg text-muted-foreground">{t('privacy.intro')}</p>
        </div>
        <section aria-labelledby="privacy-screens" className="flex flex-col gap-3">
          <h2 id="privacy-screens" className="text-xl font-semibold">
            {t('privacy.screens.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.screens.body')}</p>
            <p>{t('privacy.screens.with')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-events" className="flex flex-col gap-3">
          <h2 id="privacy-events" className="text-xl font-semibold">
            {t('privacy.events.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.events.body')}</p>
            <RecordedEvents />
          </div>
        </section>
        <section aria-labelledby="privacy-errors" className="flex flex-col gap-3">
          <h2 id="privacy-errors" className="text-xl font-semibold">
            {t('privacy.errors.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.errors.browser')}</p>
            <p>{t('privacy.errors.server')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-not" className="flex flex-col gap-3">
          <h2 id="privacy-not" className="text-xl font-semibold">
            {t('privacy.not.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.not.typed')}</p>
            <p>{t('privacy.not.staffLink')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-who" className="flex flex-col gap-3">
          <h2 id="privacy-who" className="text-xl font-semibold">
            {t('privacy.who.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.who.nobody')}</p>
            <p>{t('privacy.who.kept', { days: DATA_RETENTION_DAYS })}</p>
          </div>
        </section>
      </main>
    </>
  );
}
