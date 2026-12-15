import type { ReactNode } from 'react';
import { AppFooter } from './app-footer/app-footer';
import { ApiStatusAlert } from './api-status-alert/api-status-alert';
import { Toaster } from '@/shadcn/components/ui/sonner';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      {children}
      <AppFooter />
      <ApiStatusAlert />
      <Toaster />
    </div>
  );
}
