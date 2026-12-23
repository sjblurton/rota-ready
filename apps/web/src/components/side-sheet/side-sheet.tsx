import type { ReactNode } from 'react';
import { Dialog } from '@/components/dialog/dialog';
import { useOneSideSheet, WasReplacedContext } from '@/lib/one-side-sheet/one-side-sheet';

interface SideSheetProps {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
}

export function SideSheet({ open, onOpenChange, children }: SideSheetProps) {
  const { changeOpen, wasReplaced } = useOneSideSheet(onOpenChange);

  return (
    <WasReplacedContext value={wasReplaced}>
      <Dialog modal={false} open={open} onOpenChange={changeOpen}>
        {children}
      </Dialog>
    </WasReplacedContext>
  );
}
