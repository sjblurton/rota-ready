import type { ReactNode } from 'react';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';

export function SeenAllFooter({ children }: { children: ReactNode }) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return <div className="flex flex-col gap-3">{children}</div>;
  }

  return (
    <footer
      data-slot="seen-all-footer"
      className="sticky inset-x-0 bottom-0 z-40 -mx-6 -mb-6 box-border flex flex-col gap-3 border-t bg-background px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
    >
      {children}
    </footer>
  );
}
