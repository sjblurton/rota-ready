import type { ReactNode } from 'react';
import { DialogFooter as ShadcnDialogFooter } from '@/shadcn/components/ui/dialog';

interface DialogFooterProps {
  className?: string;
  children: ReactNode;
}

export function DialogFooter({ className, children }: DialogFooterProps) {
  return <ShadcnDialogFooter className={className}>{children}</ShadcnDialogFooter>;
}
