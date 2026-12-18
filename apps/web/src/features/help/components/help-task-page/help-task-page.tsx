import { Link, Navigate } from '@tanstack/react-router';
import { lazy, Suspense, type ComponentType, type LazyExoticComponent } from 'react';
import { useTranslation } from 'react-i18next';
import { helpTaskBySlug, type HelpTaskSlug } from '@/features/help/utils/help-tasks/help-tasks';
import { Button } from '@/shadcn/components/ui/button';
import { NotFoundMessage } from '@/components/not-found-message/not-found-message';
import { PublicHeader } from '@/features/users/components/public-header/public-header';

const pages: Record<HelpTaskSlug, LazyExoticComponent<ComponentType> | null> = {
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

  'draft-a-week-with-ai': null,
};

export function HelpTaskPage({ loggedIn, slug }: { loggedIn: boolean; slug: string }) {
  const { t } = useTranslation();
  const task = helpTaskBySlug(slug);
  if (!task)
    return (
      <>
        <PublicHeader loggedIn={loggedIn} />
        <main className="mx-auto max-w-2xl px-6 py-10 sm:px-10 sm:py-16">
          <NotFoundMessage
            otherWayForward={
              <Button asChild variant="outline" size="sm">
                <Link to="/help">{t('help.backToHelp')}</Link>
              </Button>
            }
          />
        </main>
      </>
    );
  const Page = pages[task.slug];
  if (!Page) return <Navigate to="/help" replace {...(task.oldSection && { hash: task.oldSection })} />;

  return (
    <>
      <PublicHeader loggedIn={loggedIn} />
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-10 sm:px-10 sm:py-16">
        <div className="flex flex-col gap-3">
          <Button asChild variant="link" size="sm" className="self-start px-0">
            <Link to="/help">{t('help.backToHelp')}</Link>
          </Button>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t(task.titleKey)}</h1>
        </div>
        <Suspense fallback={null}>
          <Page />
        </Suspense>
      </main>
    </>
  );
}
