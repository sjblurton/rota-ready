import type { ReactNode } from 'react';
import { SideSheetsContext, useSideSheets } from '@/lib/side-sheets/side-sheets';
import { AppFooter } from './app-footer/app-footer';
import { ApiStatusAlert } from './api-status-alert/api-status-alert';
import { useToasterPosition } from './use-toaster-position/use-toaster-position';
import { Toaster } from '@/shadcn/components/ui/sonner';

export function AppShell({ children }: { children: ReactNode }) {
  const toasterPosition = useToasterPosition();
  const sideSheets = useSideSheets();
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground has-[[data-slot=phone-rota-bar]]:pb-(--bottom-bar-height) has-[[data-slot=phone-rota-bar]]:[--bottom-bar-height:calc(3.25rem+max(0.5rem,env(safe-area-inset-bottom)))] has-[[data-slot=add-staff-member-bar]]:pb-(--bottom-bar-height) has-[[data-slot=add-staff-member-bar]]:[--bottom-bar-height:calc(3.9375rem+max(1rem,env(safe-area-inset-bottom)))]">
      <SideSheetsContext value={sideSheets}>
        <div className="flex-1">{children}</div>
      </SideSheetsContext>
      <AppFooter />
      <ApiStatusAlert />
      <Toaster {...toasterPosition} />
    </div>
  );
}
