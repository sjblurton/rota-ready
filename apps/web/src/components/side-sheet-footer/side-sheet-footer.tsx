import type { ComponentProps } from 'react';
import { SheetFooter } from '@/shadcn/components/ui/sheet';

export function SideSheetFooter(props: Omit<ComponentProps<typeof SheetFooter>, 'className'>) {
  return <SheetFooter className="grid grid-cols-2 border-t" {...props} />;
}
