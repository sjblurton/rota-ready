import type { ReactNode } from 'react';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { SideSheetFooter } from '@/components/side-sheet-footer/side-sheet-footer';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function DayButtonsFooter({ children }: { children: ReactNode }) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return <SideSheetFooter>{children}</SideSheetFooter>;
  }
  return <DialogFooter layout="columns">{children}</DialogFooter>;
}
