import type { ReactNode } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogDescription, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import { SheetDescription, SheetHeader, SheetTitle } from '@/shadcn/components/ui/sheet';

interface PanelHeaderProps {
  title: string;
  children: ReactNode;
}

export function PanelHeader({ title, children }: PanelHeaderProps) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return (
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription className="break-words">{children}</SheetDescription>
      </SheetHeader>
    );
  }
  return (
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription className="break-words">{children}</DialogDescription>
    </DialogHeader>
  );
}
