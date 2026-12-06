import type { QueryClient } from '@tanstack/react-query';
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import { NotFoundMessage } from '@/components/not-found-message';
import { Toaster } from '@/components/ui/sonner';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <div className="min-h-svh bg-background text-foreground">
      <Outlet />
      <Toaster />
    </div>
  ),
  notFoundComponent: () => (
    <main className="mx-auto max-w-xl p-6 sm:p-10">
      <NotFoundMessage />
    </main>
  ),
});
