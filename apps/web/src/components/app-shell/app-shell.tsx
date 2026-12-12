import type { ReactNode } from 'react';
import { ApiStatusAlert } from '@/components/api-status-alert/api-status-alert';
import { Toaster } from '@/components/ui/sonner';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <ApiStatusAlert />
      {children}
      <Toaster />
    </div>
  );
}
