import { useState, type ReactNode } from 'react';
import { useCloseOnBack } from '@/lib/close-on-back/close-on-back';
import { DropdownMenu } from '@/shadcn/components/ui/dropdown-menu';

export function BackClosingMenu({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  useCloseOnBack({ open: isOpen });

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      {children}
    </DropdownMenu>
  );
}
