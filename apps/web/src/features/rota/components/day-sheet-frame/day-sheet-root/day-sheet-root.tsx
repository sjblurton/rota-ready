import type { ReactNode } from 'react';
import { Dialog } from '@/components/dialog/dialog';
import { SideSheet } from '@/components/side-sheet/side-sheet';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

interface DaySheetRootProps {
  sheetId: string;
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}

export function DaySheetRoot({ sheetId, open, onOpenChange, children }: DaySheetRootProps) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return (
      <SideSheet sheetId={sheetId} open={open} onOpenChange={onOpenChange}>
        {children}
      </SideSheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {children}
    </Dialog>
  );
}
