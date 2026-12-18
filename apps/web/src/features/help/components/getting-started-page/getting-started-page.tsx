import { DAILY_REST_HOURS, WEEKLY_REST_HOURS, planAllows } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { HelpTaskCards } from './help-task-cards/help-task-cards';
import { UpgradeToProDialog } from '@/features/plans/components/upgrade-to-pro-dialog/upgrade-to-pro-dialog';
import { PublicHeader } from '@/features/users/components/public-header/public-header';

const freePlanValues = { staffMemberLimit: planAllows.free.staffMemberLimit };
const restValues = { dailyRestHours: DAILY_REST_HOURS, weeklyRestHours: WEEKLY_REST_HOURS };

export function GettingStartedPage({ loggedIn }: { loggedIn: boolean }) {
  const { t } = useTranslation();
  const steps: { id: string; title: string; body: ReactNode }[] = [
    {
      id: 'venue',
      title: t('help.venue.title'),
      body: (
        <>
          <p>{t('help.venue.account')}</p>
          <p>{t('help.venue.settings')}</p>
          <p>{t('help.venue.shiftNeeds')}</p>
        </>
      ),
    },
    {
      id: 'staff',
      title: t('help.staff.title'),
      body: (
        <>
          <p>{t('help.staff.add')}</p>
          <p>{t('help.staff.hoursAndNote')}</p>
          <p>{t('help.staff.unavailable')}</p>
          <p>{t('help.staff.archive', freePlanValues)}</p>
        </>
      ),
    },
    {
      id: 'week',
      title: t('help.week.title'),
      body: (
        <>
          <p>{t('help.week.shifts')}</p>
          <p>{t('help.week.days')}</p>
          <p>{t('help.week.overnight')}</p>
          <p>{t('help.week.copy')}</p>
          <p>{t('help.week.departments')}</p>
          <p>{t('help.week.rest', restValues)}</p>
          <p>{t('help.week.unavailableAndHours')}</p>
        </>
      ),
    },
    {
      id: 'publish',
      title: t('help.publish.title'),
      body: (
        <>
          <p>{t('help.publish.draft')}</p>
          <p>{t('help.publish.staffLinks')}</p>
        </>
      ),
    },
    {
      id: 'responses',
      title: t('help.responses.title'),
      body: (
        <>
          <p>{t('help.responses.intro')}</p>
          <ul className="list-disc pl-5 marker:text-muted-foreground">
            <li>{t('help.responses.pending')}</li>
            <li>{t('help.responses.confirmed')}</li>
            <li>{t('help.responses.declined')}</li>
            <li>{t('help.responses.noReply')}</li>
          </ul>
        </>
      ),
    },
    {
      id: 'changes',
      title: t('help.changes.title'),
      body: (
        <>
          <p>{t('help.changes.changed')}</p>
          <p>{t('help.changes.sendUpdates')}</p>
        </>
      ),
    },
    {
      id: 'plans',
      title: t('help.plans.title'),
      body: (
        <>
          <p>{t('help.plans.free', freePlanValues)}</p>
          <p>{t('help.plans.pro')}</p>
          <div>
            <UpgradeToProDialog />
          </div>
        </>
      ),
    },
  ];

  return (
    <>
      <PublicHeader loggedIn={loggedIn} />
      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-10 sm:px-10 sm:py-16">
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('help.title')}</h1>
          <p className="text-lg text-muted-foreground">{t('help.intro')}</p>
        </div>
        <HelpTaskCards loggedIn={loggedIn} />
        <nav aria-labelledby="help-steps" className="flex flex-col gap-2">
          <h2 id="help-steps" className="text-sm font-medium text-muted-foreground">
            {t('help.contents')}
          </h2>
          <ol className="list-inside list-decimal text-sm marker:text-muted-foreground sm:columns-2">
            {steps.map((step) => (
              <li key={step.id} className="py-1">
                <a href={`#${step.id}`} className="underline-offset-4 hover:underline">
                  {step.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {steps.map((step) => (
          <section
            key={step.id}
            id={step.id}
            aria-labelledby={`${step.id}-title`}
            className="flex scroll-mt-6 flex-col gap-3"
          >
            <h2 id={`${step.id}-title`} className="text-xl font-semibold">
              {step.title}
            </h2>
            <div className="flex flex-col gap-3 text-muted-foreground">{step.body}</div>
          </section>
        ))}
      </main>
    </>
  );
}
