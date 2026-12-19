import { useTranslation } from 'react-i18next';
import { HelpTaskCards } from './help-task-cards/help-task-cards';
import { PlansCard } from './plans-card/plans-card';
import { PublicHeader } from '@/features/users/components/public-header/public-header';

export function GettingStartedPage({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();

  return (
    <>
      <PublicHeader loggedIn={loggedIn} />
      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-10 sm:px-10 sm:py-16">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('help.title')}</h1>
          <p className="text-lg text-muted-foreground">{t('help.intro')}</p>
        </div>
        <HelpTaskCards loggedIn={loggedIn} />
        <PlansCard loggedIn={loggedIn} />
      </main>
    </>
  );
}
