import type { ReactNode } from 'react';
import { AppFooter } from './app-footer/app-footer';
import { ApiStatusAlert } from './api-status-alert/api-status-alert';
import { useToasterPosition } from './use-toaster-position/use-toaster-position';
import { Toaster } from '@/shadcn/components/ui/sonner';

export function AppShell({ children }: { children: ReactNode }) {
  const toasterPosition = useToasterPosition();
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <div className="flex-1">{children}</div>
      <AppFooter />
      <ApiStatusAlert />
      <Toaster position={toasterPosition} />
    </div>
  );
}
