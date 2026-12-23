import { createContext, type ReactNode } from 'react';
import { useCloseOnBack } from '@/lib/close-on-back/close-on-back';
import { Sheet } from '@/shadcn/components/ui/sheet';

export const SideSheetIdContext = createContext('');

interface SideSheetProps {
  sheetId: string;
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}

export function SideSheet({ sheetId, open, onOpenChange, children }: SideSheetProps) {
  useCloseOnBack({ open });

  return (
    <SideSheetIdContext value={sheetId}>
      <Sheet modal={false} open={open} onOpenChange={onOpenChange}>
        {children}
      </Sheet>
    </SideSheetIdContext>
  );
}
