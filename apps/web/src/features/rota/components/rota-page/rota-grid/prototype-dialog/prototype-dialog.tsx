import type { ComponentProps, ReactNode } from 'react';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import type { PrototypeVariant } from '@/features/rota/components/rota-page/use-prototype-variant/use-prototype-variant';
import { DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/shadcn/components/ui/dialog';

interface PrototypeDialogProps {
  variant: PrototypeVariant;
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  trigger: ReactNode;
  title: ReactNode;
  description: ReactNode;
  onCloseAutoFocus?: ComponentProps<typeof DialogContent>['onCloseAutoFocus'];
  children: ReactNode;
}

const box: Record<PrototypeVariant, string> = {
  A: 'sm:max-w-[50rem] p-6 pb-16',
  B: 'top-0 right-0 left-auto flex h-dvh max-h-dvh w-[32rem] sm:max-w-none translate-x-0 translate-y-0 flex-col rounded-none border-l p-6 pb-16 shadow-2xl data-open:zoom-in-100 data-open:slide-in-from-right data-closed:zoom-out-100 data-closed:slide-out-to-right',
  C: 'top-auto bottom-0 left-0 flex max-h-[60dvh] w-full max-w-none sm:max-w-none translate-x-0 translate-y-0 flex-col rounded-b-none border-t-2 px-8 pt-5 pb-16 shadow-2xl data-open:zoom-in-100 data-open:slide-in-from-bottom data-closed:zoom-out-100 data-closed:slide-out-to-bottom',
};

export function PrototypeDialog({
  variant,
  open,
  onOpenChange,
  trigger,
  title,
  description,
  onCloseAutoFocus,
  children,
}: PrototypeDialogProps) {
  const isModal = variant === 'A';
  return (
    <Dialog open={open} onOpenChange={onOpenChange} modal={isModal}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        className={box[variant]}
        {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
        onFocusOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          const target = event.target;
          if (target instanceof Element && target.closest('[data-prototype-switcher]')) {
            event.preventDefault();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        <DialogBody className={isModal ? '' : 'min-h-0 flex-1 overflow-y-auto'}>{children}</DialogBody>
      </DialogContent>
    </Dialog>
  );
}
