import { Link } from '@tanstack/react-router';
import rotaScreenshot from '../../../../../../../docs/images/rota-grid.webp';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardDescription } from '@/components/card-description/card-description';
import { CardFooter } from '@/components/card-footer/card-footer';
import { CardHeader } from '@/components/card-header/card-header';
import { CardTitle } from '@/components/card-title/card-title';
import { PlanFeatureList } from '@/features/plans/components/plan-feature-list/plan-feature-list';
import { ProPlanCard } from '@/features/plans/components/pro-plan-card/pro-plan-card';
import { PublicHeader } from '@/features/users/components/public-header/public-header';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

export function LandingPage() {
  const { t } = useTranslation();
  const steps = [
    { title: t('landing.howItWorks.build.title'), body: t('landing.howItWorks.build.body') },
    { title: t('landing.howItWorks.publish.title'), body: t('landing.howItWorks.publish.body') },
    { title: t('landing.howItWorks.confirm.title'), body: t('landing.howItWorks.confirm.body') },
  ];
  const freeFeatures = [
    t('landing.plans.free.venue'),
    t('landing.plans.free.staff'),
    t('landing.plans.free.rotas'),
    t('landing.plans.free.responses'),
    t('landing.plans.free.copyLinks'),
  ];

  return (
    <>
      <PublicHeader loggedIn={false} />
      <main className="mx-auto flex max-w-app flex-col gap-16 px-6 py-12 sm:px-10 sm:py-20">
        <section className="flex max-w-2xl flex-col items-start gap-6">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{t('landing.title')}</h1>
          <p className="text-lg text-muted-foreground">{t('landing.pitch')}</p>
          <FullSizeButton asChild size="lg">
            <Link to="/signup">{t('landing.startFree')}</Link>
          </FullSizeButton>
        </section>
        <img
          src={rotaScreenshot}
          alt={t('landing.rotaScreenshot')}
          width={2560}
          height={1920}
          className="h-auto w-full rounded-xl border shadow-sm"
        />
        <section aria-labelledby="how-it-works" className="flex flex-col gap-6">
          <h2 id="how-it-works" className="text-2xl font-semibold">
            {t('landing.howItWorks.title')}
          </h2>
          <ol className="grid list-inside list-decimal gap-6 marker:text-lg marker:font-semibold marker:text-primary sm:grid-cols-3">
            {steps.map((step) => (
              <li key={step.title}>
                <h3 className="inline font-medium">{step.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
        <section aria-labelledby="plans" className="flex flex-col gap-6">
          <h2 id="plans" className="text-2xl font-semibold">
            {t('landing.plans.title')}
          </h2>
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  <h3 className="text-xl">{t('landing.plans.free.name')}</h3>
                </CardTitle>
                <CardDescription>{t('landing.plans.free.description')}</CardDescription>
              </CardHeader>
              <CardContent layout="fill">
                <PlanFeatureList features={freeFeatures} />
              </CardContent>
              <CardFooter>
                <FullSizeButton asChild className="w-full">
                  <Link to="/signup">{t('landing.startFree')}</Link>
                </FullSizeButton>
              </CardFooter>
            </Card>
            <ProPlanCard />
          </div>
        </section>
      </main>
    </>
  );
}
