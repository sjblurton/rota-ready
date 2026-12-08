import type { ReactNode } from 'react';
import { Toaster } from '@/components/ui/sonner';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-background text-foreground">
      {children}
      <Toaster />
    </div>
  );
}
