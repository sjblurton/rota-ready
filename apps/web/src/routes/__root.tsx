import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { AppShell } from '@/components/app-shell/app-shell';
import { ConfirmDialogProvider } from '@/components/confirm-dialog/confirm-dialog';
import { NotFoundPage } from '@/components/not-found-page/not-found-page';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <ConfirmDialogProvider>
      <AppShell>
        <Outlet />
      </AppShell>
    </ConfirmDialogProvider>
  ),
  notFoundComponent: NotFoundPage,
});
