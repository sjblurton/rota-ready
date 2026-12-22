import { useState, type ComponentProps } from 'react';
import { useCloseOnBack } from '@/lib/close-on-back/close-on-back';
import { Dialog as ShadcnDialog } from '@/shadcn/components/ui/dialog';

export {
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
export { DialogContent } from './dialog-content/dialog-content';
export { DialogBody } from './dialog-body/dialog-body';
export { DialogMoreActions } from './dialog-more-actions/dialog-more-actions';
export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog/alert-dialog';
export { AlertDialogContent } from './alert-dialog-content/alert-dialog-content';

export function Dialog({ open, defaultOpen = false, onOpenChange, ...props }: ComponentProps<typeof ShadcnDialog>) {
  const [isOpenInside, setIsOpenInside] = useState(defaultOpen);
  const isOpen = open ?? isOpenInside;
  useCloseOnBack({ open: isOpen });

  function changeOpen(isNextOpen: boolean) {
    setIsOpenInside(isNextOpen);
    onOpenChange?.(isNextOpen);
  }

  return <ShadcnDialog open={isOpen} onOpenChange={changeOpen} {...props} />;
}
