import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { AppShell } from '@/components/app-shell/app-shell';
import { ConfirmDialog } from '@/components/confirm-dialog/confirm-dialog';
import { SentRotaDialog } from '@/features/rota/components/sent-rota-dialog/sent-rota-dialog';
import { NotFoundPage } from '@/components/not-found-page/not-found-page';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <>
      <AppShell>
        <Outlet />
      </AppShell>
      <ConfirmDialog />
      <SentRotaDialog />
    </>
  ),
  notFoundComponent: NotFoundPage,
});
