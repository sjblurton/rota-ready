import { useState, type ComponentProps } from 'react';
import { useCloseOnBack } from '@/lib/close-on-back/close-on-back';
import { Dialog as ShadcnDialog } from '@/shadcn/components/ui/dialog';

export function Dialog({ open, defaultOpen = false, onOpenChange, ...props }: ComponentProps<typeof ShadcnDialog>) {
  const [isOpenInside, setIsOpenInside] = useState(defaultOpen);
  const isOpen = open ?? isOpenInside;
  useCloseOnBack({ open: isOpen });

  function changeOpen(isNextOpen: boolean) {
    setIsOpenInside(isNextOpen);
    onOpenChange?.(isNextOpen);
  }

  return <ShadcnDialog open={isOpen} onOpenChange={changeOpen} {...props} />;
}
