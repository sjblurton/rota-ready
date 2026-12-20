import type { ReactNode } from 'react';
import { AppFooter } from './app-footer/app-footer';
import { ApiStatusAlert } from './api-status-alert/api-status-alert';
import { Toaster } from '@/shadcn/components/ui/sonner';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <div className="flex-1">{children}</div>
      <AppFooter />
      <ApiStatusAlert />
      <Toaster className="toaster group max-sm:top-3! max-sm:bottom-auto!" />
    </div>
  );
}
