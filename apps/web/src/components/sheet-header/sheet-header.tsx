import type { ComponentProps } from 'react';
import { SheetHeader as ShadcnSheetHeader } from '@/shadcn/components/ui/sheet';

export function SheetHeader(props: Omit<ComponentProps<typeof ShadcnSheetHeader>, 'className'>) {
  return <ShadcnSheetHeader className="pr-12" {...props} />;
}
