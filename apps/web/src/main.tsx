import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { toast } from 'sonner';
import { createRoot } from 'react-dom/client';
import { isReportedApiFailure, wasNotSentBecauseOffline } from './lib/api/api';
import { PageLoading } from './components/page-loading/page-loading';
import { reportCrash, screenPattern, startErrorReporting, venueIdOrNull } from './lib/error-reporting/error-reporting';
import { listenForInstallPrompt } from './lib/install-prompt/install-prompt';
import { startStaffAppWorker } from './lib/staff-app-worker/staff-app-worker';
import { recordPageView } from './lib/usage/usage';
import { keepStaffShiftsOnThisPhone } from './features/staff-links/queries/staff-link-queries/staff-link-queries';
import { staffAppToken } from './features/staff-links/utils/staff-app-token/staff-app-token';
import { i18n } from './i18n/i18n';
import './index.css';
import { routeTree } from './routeTree.gen';

document.title = i18n.t('app.name');

const STAFF_LINK_ROUTE = '/s/$token';
const STAFF_APP_ROUTE = '/my-shifts/$staffMemberId';

const queryClient = new QueryClient({
  defaultOptions: { queries: { networkMode: 'always' }, mutations: { networkMode: 'always' } },
  mutationCache: new MutationCache({
    onError: (error) => {
      if (wasNotSentBecauseOffline(error)) {
        toast.error(i18n.t('errors.offlineNotSaved'));
      }
    },
  }),
});
keepStaffShiftsOnThisPhone(queryClient);

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPendingComponent: PageLoading,
  defaultOnCatch: reportCrash,
});

function currentSite() {
  const { pathname, search } = router.latestLocation;
  const matches = router.matchRoutes(pathname, search);
  const venueMatch = matches.find((match) => 'venueId' in match.params);
  const tokenMatch = matches.find((match) => match.fullPath === STAFF_LINK_ROUTE);
  const appMatch = matches.find((match) => match.fullPath === STAFF_APP_ROUTE);
  const linkToken = (tokenMatch?.params as Record<string, unknown> | undefined)?.token;
  const staffMemberId = (appMatch?.params as Record<string, unknown> | undefined)?.staffMemberId;
  const appToken = typeof staffMemberId === 'string' ? staffAppToken(staffMemberId) : null;
  return {
    staffLinkToken: typeof linkToken === 'string' ? linkToken : appToken,
    screen: screenPattern(matches.at(-1)?.fullPath ?? '/'),
    venueId: venueIdOrNull(venueMatch ? (venueMatch.params as Record<string, unknown>).venueId : null),
  };
}

listenForInstallPrompt();
startStaffAppWorker({ pathname: location.pathname, queryClient });
startErrorReporting({ isAlreadyHandled: isReportedApiFailure, site: currentSite });

router.subscribe('onResolved', () => recordPageView(currentSite(), router.latestLocation.pathname));

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Missing #root element');
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
