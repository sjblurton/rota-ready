import type { ComponentProps } from 'react';
import { SheetDescription as ShadcnSheetDescription } from '@/shadcn/components/ui/sheet';

export function SheetDescription(props: Omit<ComponentProps<typeof ShadcnSheetDescription>, 'className'>) {
  return <ShadcnSheetDescription className="break-words" {...props} />;
}
