import type { ReactNode } from 'react';
import { useCloseOnBack } from '@/lib/close-on-back/close-on-back';
import { SideSheetReplacedContext } from '@/lib/side-sheet-replaced/side-sheet-replaced';
import { Sheet } from '@/shadcn/components/ui/sheet';
import { useOneSideSheet } from './use-one-side-sheet';

interface SideSheetProps {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}

export function SideSheet({ open, onOpenChange, children }: SideSheetProps) {
  const { changeOpen, wasReplaced } = useOneSideSheet(onOpenChange);
  useCloseOnBack({ open });

  return (
    <SideSheetReplacedContext value={wasReplaced}>
      <Sheet modal={false} open={open} onOpenChange={changeOpen}>
        {children}
      </Sheet>
    </SideSheetReplacedContext>
  );
}
