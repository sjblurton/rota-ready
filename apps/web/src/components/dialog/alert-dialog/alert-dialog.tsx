import { useState, type ComponentProps } from 'react';
import { useCloseOnBack } from '@/lib/close-on-back/close-on-back';
import { AlertDialog as ShadcnAlertDialog } from '@/shadcn/components/ui/alert-dialog';

export {
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';

export function AlertDialog({
  open,
  defaultOpen = false,
  onOpenChange,
  ...props
}: ComponentProps<typeof ShadcnAlertDialog>) {
  const [isOpenInside, setIsOpenInside] = useState(defaultOpen);
  const isOpen = open ?? isOpenInside;
  useCloseOnBack({ open: isOpen });

  function changeOpen(isNextOpen: boolean) {
    setIsOpenInside(isNextOpen);
    onOpenChange?.(isNextOpen);
  }

  return <ShadcnAlertDialog open={isOpen} onOpenChange={changeOpen} {...props} />;
}
