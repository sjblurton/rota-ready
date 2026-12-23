import type { ReactNode } from 'react';
import { SideSheetFooter } from '@/components/side-sheet-footer/side-sheet-footer';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogFooter } from '@/shadcn/components/ui/dialog';

export function DayButtonsFooter({ children }: { children: ReactNode }) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return <SideSheetFooter>{children}</SideSheetFooter>;
  }
  return <DialogFooter className="mt-auto grid grid-cols-2 gap-2 sm:grid-cols-2">{children}</DialogFooter>;
}
