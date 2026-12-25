import type { ComponentProps } from 'react';
import { AlertDialogFooter as ShadcnAlertDialogFooter } from '@/shadcn/components/ui/alert-dialog';

type AlertDialogFooterProps = Omit<ComponentProps<typeof ShadcnAlertDialogFooter>, 'className'>;

export function AlertDialogFooter(props: AlertDialogFooterProps) {
  return <ShadcnAlertDialogFooter className="max-lg:[&>button]:min-h-11" {...props} />;
}
