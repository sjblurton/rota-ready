import type { ReactNode } from 'react';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { SheetDescription } from '@/components/sheet-description/sheet-description';
import { SheetHeader } from '@/components/sheet-header/sheet-header';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { SheetTitle } from '@/shadcn/components/ui/sheet';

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
        <SheetDescription>{children}</SheetDescription>
      </SheetHeader>
    );
  }
  return (
    <DialogHeader>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription>{children}</DialogDescription>
    </DialogHeader>
  );
}
