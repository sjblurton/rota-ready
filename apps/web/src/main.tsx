import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createRouter, RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { isReportedApiFailure } from './lib/api/api';
import { PageLoading } from './components/page-loading/page-loading';
import { reportCrash, screenPattern, startErrorReporting, venueIdOrNull } from './lib/error-reporting/error-reporting';
import { i18n } from './i18n/i18n';
import './index.css';
import { routeTree } from './routeTree.gen';

document.title = i18n.t('app.name');

const queryClient = new QueryClient();
const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPendingComponent: PageLoading,
  defaultOnCatch: reportCrash,
});

startErrorReporting({
  isAlreadyHandled: isReportedApiFailure,
  site: () => {
    const { pathname, search } = router.latestLocation;
    const matches = router.matchRoutes(pathname, search);
    const venueMatch = matches.find((match) => 'venueId' in match.params);
    return {
      screen: screenPattern(matches.at(-1)?.fullPath ?? '/'),
      venueId: venueIdOrNull(venueMatch ? (venueMatch.params as Record<string, unknown>).venueId : null),
    };
  },
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Missing #root element');

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
