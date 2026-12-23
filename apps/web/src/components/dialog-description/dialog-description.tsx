import type { ComponentProps } from 'react';
import { DialogDescription as ShadcnDialogDescription } from '@/shadcn/components/ui/dialog';

export function DialogDescription(props: Omit<ComponentProps<typeof ShadcnDialogDescription>, 'className'>) {
  return <ShadcnDialogDescription className="break-words" {...props} />;
}
