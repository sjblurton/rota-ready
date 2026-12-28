import { Link } from '@tanstack/react-router';
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { useTranslation } from 'react-i18next';
import { helpTaskBySlug, paidExtraOf, type HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';
import { Button } from '@/shadcn/components/ui/button';
import { NotFoundMessage } from '@/components/not-found-message/not-found-message';
import { PaidExtraBadge } from '@/features/help/components/paid-extra-badge/paid-extra-badge';
import { RotaHelpKey } from './rota-help-key/rota-help-key';
import { PublicHeader } from '@/features/users/components/public-header/public-header';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';

const pages: Record<HelpTaskSlug, LazyExoticComponent<ComponentType<{ loggedIn: boolean }>>> = {
  'set-up-your-venue': lazy(() =>
    import('./set-up-your-venue-page/set-up-your-venue-page').then((module) => ({
      default: module.SetUpYourVenuePage,
    })),
  ),

  'add-your-staff': lazy(() =>
    import('./add-your-staff-page/add-your-staff-page').then((module) => ({ default: module.AddYourStaffPage })),
  ),

  'build-a-week': lazy(() =>
    import('./build-a-week-page/build-a-week-page').then((module) => ({ default: module.BuildAWeekPage })),
  ),

  'copy-last-week': lazy(() =>
    import('./copy-last-week-page/copy-last-week-page').then((module) => ({ default: module.CopyLastWeekPage })),
  ),

  'publish-and-send-staff-links': lazy(() =>
    import('./publish-and-send-staff-links-page/publish-and-send-staff-links-page').then((module) => ({
      default: module.PublishAndSendStaffLinksPage,
    })),
  ),

  'see-whos-confirmed': lazy(() =>
    import('./see-whos-confirmed-page/see-whos-confirmed-page').then((module) => ({
      default: module.SeeWhosConfirmedPage,
    })),
  ),

  'change-a-published-week': lazy(() =>
    import('./change-a-published-week-page/change-a-published-week-page').then((module) => ({
      default: module.ChangeAPublishedWeekPage,
    })),
  ),

  'draft-a-week-with-ai': lazy(() =>
    import('./draft-a-week-with-ai-page/draft-a-week-with-ai-page').then((module) => ({
      default: module.DraftAWeekWithAiPage,
    })),
  ),

  'put-your-shifts-on-your-phone': lazy(() =>
    import('./put-your-shifts-on-your-phone-page/put-your-shifts-on-your-phone-page').then((module) => ({
      default: module.PutYourShiftsOnYourPhonePage,
    })),
  ),
};

const slugsWithRotaKey = new Set<HelpTaskSlug>(['build-a-week', 'see-whos-confirmed']);

type HelpTaskPageProps = { loggedIn: boolean; slug: string };

export function HelpTaskPage({ loggedIn, slug }: HelpTaskPageProps) {
  const { t } = useTranslation();
  const task = helpTaskBySlug(slug);
  if (!task) {
    return (
      <>
        <PublicHeader loggedIn={loggedIn} />
        <main className="mx-auto max-w-2xl px-6 py-10 sm:px-10 sm:py-16">
          <NotFoundMessage
            otherWayForward={
              <FullSizeButton asChild variant="outline" size="sm">
                <Link to="/help">{t('help.backToHelp')}</Link>
              </FullSizeButton>
            }
          />
        </main>
      </>
    );
  }
  const Page = pages[task.slug];
  const paidExtra = paidExtraOf(task.slug);

  return (
    <>
      <PublicHeader loggedIn={loggedIn} />
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-10 sm:px-10 sm:py-16">
        <div className="flex flex-col gap-3">
          <Button asChild variant="link" size="sm" className="self-start px-0">
            <Link to="/help">{t('help.backToHelp')}</Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t(task.titleKey)}</h1>
            {paidExtra && <PaidExtraBadge loggedIn={loggedIn} feature={paidExtra} />}
          </div>
        </div>
        {slugsWithRotaKey.has(task.slug) && <RotaHelpKey />}
        <Suspense fallback={null}>
          <Page loggedIn={loggedIn} />
        </Suspense>
      </main>
    </>
  );
}
