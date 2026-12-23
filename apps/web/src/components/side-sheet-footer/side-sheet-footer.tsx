import type { ReactNode } from 'react';
import { SheetFooter } from '@/shadcn/components/ui/sheet';

export function SideSheetFooter({ children }: { children: ReactNode }) {
  return <SheetFooter className="grid grid-cols-2 border-t">{children}</SheetFooter>;
}
