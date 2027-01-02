import { DATA_RETENTION_DAYS, ROTA_HISTORY_RETENTION_MONTHS } from '@rota-ready/shared';
import { Trans, useTranslation } from 'react-i18next';
import { BackButton } from '@/components/back-button/back-button';
import { useIsFromStaffPage } from '@/lib/use-is-from-staff-page/use-is-from-staff-page';
import { PrivacyEmail } from './privacy-email/privacy-email';
import { RecordedEvents } from './recorded-events/recorded-events';
import { PublicHeader } from '@/features/users/components/public-header/public-header';

export function PrivacyPage({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();
  const isFromStaffPage = useIsFromStaffPage();

  return (
    <>
      <PublicHeader loggedIn={loggedIn} />
      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-10 sm:px-10 sm:py-16">
        <div className="flex flex-col gap-3">
          {isFromStaffPage && <BackButton />}
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('privacy.title')}</h1>
          <p className="text-lg text-muted-foreground">{t('privacy.intro')}</p>
        </div>
        <section aria-labelledby="privacy-controller" className="flex flex-col gap-3">
          <h2 id="privacy-controller" className="text-xl font-semibold">
            {t('privacy.controller.title')}
          </h2>
          <p className="text-muted-foreground">
            <Trans i18nKey="privacy.controller.body" components={{ email: <PrivacyEmail /> }} />
          </p>
        </section>
        <section aria-labelledby="privacy-stored" className="flex flex-col gap-3">
          <h2 id="privacy-stored" className="text-xl font-semibold">
            {t('privacy.stored.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.stored.body')}</p>
            <ul className="flex list-disc flex-col gap-2 pl-6">
              <li>{t('privacy.stored.account')}</li>
              <li>{t('privacy.stored.venues')}</li>
              <li>{t('privacy.stored.staff')}</li>
              <li>{t('privacy.stored.rota')}</li>
            </ul>
          </div>
        </section>
        <section aria-labelledby="privacy-seen-by" className="flex flex-col gap-3">
          <h2 id="privacy-seen-by" className="text-xl font-semibold">
            {t('privacy.seenBy.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.seenBy.venue')}</p>
            <p>{t('privacy.seenBy.colleagues')}</p>
            <p>{t('privacy.seenBy.staffLink')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-history" className="flex flex-col gap-3">
          <h2 id="privacy-history" className="text-xl font-semibold">
            {t('privacy.history.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.history.body')}</p>
            <p>{t('privacy.history.holds')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-usage" className="flex flex-col gap-3">
          <h2 id="privacy-usage" className="text-xl font-semibold">
            {t('privacy.usage.title')}
          </h2>
          <p className="text-muted-foreground">{t('privacy.usage.body')}</p>
        </section>
        <section aria-labelledby="privacy-screens" className="flex flex-col gap-3">
          <h3 id="privacy-screens" className="text-lg font-semibold">
            {t('privacy.screens.title')}
          </h3>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.screens.body')}</p>
            <p>{t('privacy.screens.with')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-events" className="flex flex-col gap-3">
          <h3 id="privacy-events" className="text-lg font-semibold">
            {t('privacy.events.title')}
          </h3>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.events.body')}</p>
            <RecordedEvents />
          </div>
        </section>
        <section aria-labelledby="privacy-errors" className="flex flex-col gap-3">
          <h3 id="privacy-errors" className="text-lg font-semibold">
            {t('privacy.errors.title')}
          </h3>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.errors.browser')}</p>
            <p>{t('privacy.errors.server')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-not" className="flex flex-col gap-3">
          <h3 id="privacy-not" className="text-lg font-semibold">
            {t('privacy.not.title')}
          </h3>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.not.typed')}</p>
            <p>{t('privacy.not.staffLink')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-device" className="flex flex-col gap-3">
          <h2 id="privacy-device" className="text-xl font-semibold">
            {t('privacy.device.title')}
          </h2>
          <p className="text-muted-foreground">{t('privacy.device.body')}</p>
        </section>
        <section aria-labelledby="privacy-who" className="flex flex-col gap-3">
          <h2 id="privacy-who" className="text-xl font-semibold">
            {t('privacy.who.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.who.supabase')}</p>
            <p>{t('privacy.who.render')}</p>
            <p>{t('privacy.who.resend')}</p>
            <p>{t('privacy.who.whatsApp')}</p>
            <p>{t('privacy.who.draft')}</p>
            <p>{t('privacy.who.nobody')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-why" className="flex flex-col gap-3">
          <h2 id="privacy-why" className="text-xl font-semibold">
            {t('privacy.why.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.why.service')}</p>
            <p>{t('privacy.why.records')}</p>
            <p>{t('privacy.why.history')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-kept" className="flex flex-col gap-3">
          <h2 id="privacy-kept" className="text-xl font-semibold">
            {t('privacy.kept.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>{t('privacy.kept.records', { days: DATA_RETENTION_DAYS })}</p>
            <p>{t('privacy.kept.history', { months: ROTA_HISTORY_RETENTION_MONTHS })}</p>
            <p>{t('privacy.kept.account')}</p>
          </div>
        </section>
        <section aria-labelledby="privacy-rights" className="flex flex-col gap-3">
          <h2 id="privacy-rights" className="text-xl font-semibold">
            {t('privacy.rights.title')}
          </h2>
          <div className="flex flex-col gap-3 text-muted-foreground">
            <p>
              <Trans i18nKey="privacy.rights.body" components={{ email: <PrivacyEmail /> }} />
            </p>
            <p>{t('privacy.rights.staff')}</p>
            <p>{t('privacy.rights.complain')}</p>
          </div>
        </section>
      </main>
    </>
  );
}
