import type { ReactNode } from 'react';
import { DialogClose as ShadcnDialogClose } from '@/shadcn/components/ui/dialog';

export function DialogClose({ children }: { children: ReactNode }) {
  return <ShadcnDialogClose asChild>{children}</ShadcnDialogClose>;
}
