import type { ReactNode } from 'react';
import { Dialog } from '@/components/dialog/dialog';
import { SideSheet } from '@/components/side-sheet/side-sheet';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

interface DaySheetRootProps {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}

export function DaySheetRoot(props: DaySheetRootProps) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return <SideSheet {...props} />;
  }
  return <Dialog {...props} />;
}
