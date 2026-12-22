import { useState, type MouseEvent, type ReactNode } from 'react';
import { useCloseOnBack } from '@/hooks/close-on-back/close-on-back';
import { usePhoneLayout } from '@/hooks/phone-layout/phone-layout';
import { dialogScreen } from '@/utils/dialog-screen/dialog-screen';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';

interface ConfirmDialogProps {
  open?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  wide?: boolean;
  cancelLabel?: string;
  confirmLabel: string;
  isDestructive?: boolean;
  isConfirmDisabled?: boolean;
  confirmDescribedBy?: string | undefined;
  onConfirm?: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  wide = false,
  cancelLabel,
  confirmLabel,
  isDestructive = false,
  isConfirmDisabled = false,
  confirmDescribedBy,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const [isOpenInside, setIsOpenInside] = useState(false);
  const isOpen = open ?? isOpenInside;
  useCloseOnBack({ open: isOpen });
  const isPhone = usePhoneLayout();
  const screen = dialogScreen(isPhone);
  const computerWidth = wide ? 'data-[size=default]:sm:max-w-md' : '';

  function changeOpen(isNextOpen: boolean) {
    setIsOpenInside(isNextOpen);
    onOpenChange?.(isNextOpen);
  }

  function confirm(event: MouseEvent) {
    if (!onConfirm) {
      return;
    }
    event.preventDefault();
    onConfirm();
  }

  return (
    <AlertDialog open={isOpen} onOpenChange={changeOpen}>
      {trigger && <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>}
      <AlertDialogContent className={`${screen.content} ${isPhone ? '' : computerWidth}`}>
        <AlertDialogHeader className={`${screen.header} ${isPhone ? 'place-items-start text-left' : ''}`}>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className={screen.body}>
          {children}
          <AlertDialogFooter>
            {cancelLabel && <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>}
            <AlertDialogAction
              variant={isDestructive ? 'destructive' : 'default'}
              disabled={isConfirmDisabled}
              aria-describedby={confirmDescribedBy}
              onClick={confirm}
            >
              {confirmLabel}
            </AlertDialogAction>
          </AlertDialogFooter>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
