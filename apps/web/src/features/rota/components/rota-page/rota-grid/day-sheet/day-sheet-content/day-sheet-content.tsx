import type { ReactNode } from 'react';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { SideSheetContent } from '@/components/side-sheet-content/side-sheet-content';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

interface DaySheetContentProps {
  onCloseAutoFocus: (event: Event) => void;
  children: ReactNode;
}

export function DaySheetContent(props: DaySheetContentProps) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return <SideSheetContent {...props} />;
  }
  return <DialogContent {...props} />;
}
