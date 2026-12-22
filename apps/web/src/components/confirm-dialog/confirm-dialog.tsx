import { useState, type MouseEvent, type ReactNode } from 'react';
import { useCloseOnBack } from '@/hooks/close-on-back/close-on-back';
import { usePhoneLayout } from '@/hooks/phone-layout/phone-layout';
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

const phoneBox =
  'w-[min(340px,calc(100vw-32px))] max-w-none! flex! max-h-[85dvh] flex-col rounded-[14px] p-5 data-[size=default]:max-w-none';
const phoneFooter =
  'mx-0 mb-0 flex-row gap-2.5 border-0 bg-transparent p-0 pt-1 [&_button]:min-h-[50px] [&_button]:flex-1 [&_button]:font-semibold [&_[data-slot=alert-dialog-action]]:flex-[2]';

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
      <AlertDialogContent className={isPhone ? phoneBox : computerWidth}>
        <AlertDialogHeader className={isPhone ? 'place-items-start text-left' : ''}>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children !== undefined && (
          <div className={isPhone ? 'flex min-h-0 flex-col gap-4 overflow-y-auto' : 'contents'}>{children}</div>
        )}
        <AlertDialogFooter className={isPhone ? phoneFooter : ''}>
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
      </AlertDialogContent>
    </AlertDialog>
  );
}
