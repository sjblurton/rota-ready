import type { ReactNode } from 'react';
import { appContent } from '@/lib/app-content/app-content';
import { SideSheetsContext, useSideSheets } from '@/lib/side-sheets/side-sheets';
import { AppFooter } from './app-footer/app-footer';
import { ApiStatusAlert } from './api-status-alert/api-status-alert';
import { useToasterPosition } from './use-toaster-position/use-toaster-position';
import { Toaster } from '@/shadcn/components/ui/sonner';
import { cn } from '@/shadcn/lib/utils';

export function AppShell({ children }: { children: ReactNode }) {
  const toasterPosition = useToasterPosition();
  const sideSheets = useSideSheets();
  return (
    <div
      className={cn(
        'flex min-h-dvh flex-col bg-background text-foreground',
        'has-data-[slot=phone-header]:[&>footer]:hidden',
        'has-[[data-slot=phone-rota-bar]_button]:pb-(--bottom-bar-height)',
        'has-[[data-slot=phone-rota-bar]_button]:[--bottom-bar-height:calc(3.75rem+max(0.5rem,env(safe-area-inset-bottom)))]',
      )}
    >
      <SideSheetsContext value={sideSheets}>
        <div ref={appContent} className="flex-1 has-[[data-slot=add-staff-member-bar]]:pb-(--bottom-bar-height)">
          {children}
        </div>
      </SideSheetsContext>
      <AppFooter />
      <ApiStatusAlert />
      <Toaster {...toasterPosition} />
    </div>
  );
}
