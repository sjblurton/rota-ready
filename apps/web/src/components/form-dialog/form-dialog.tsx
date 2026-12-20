import { XIcon } from 'lucide-react';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { useCloseOnBack } from './use-close-on-back';

type FormDialogSize = 'normal' | 'wide' | 'widest';

interface FormDialogProps {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  size?: FormDialogSize;
  closeButtonOnComputer?: boolean;
  onCloseAutoFocus?: (event: Event) => void;
  children: ReactNode;
}

const computerWidth: Record<FormDialogSize, string> = {
  normal: '',
  wide: 'sm:max-w-xl',
  widest: 'sm:max-w-2xl',
};

const fillsThePhoneScreen =
  'max-sm:inset-0 max-sm:flex max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:flex-col max-sm:gap-0 max-sm:rounded-none max-sm:p-0 max-sm:ring-0';

const footerStaysAtTheBottomOfThePhone =
  'max-sm:**:data-[slot=dialog-footer]:sticky max-sm:**:data-[slot=dialog-footer]:mt-auto max-sm:**:data-[slot=dialog-footer]:bottom-0 max-sm:**:data-[slot=dialog-footer]:mb-0 max-sm:**:data-[slot=dialog-footer]:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:**:data-[slot=dialog-footer]:rounded-none max-sm:**:data-[slot=dialog-footer]:bg-muted';

export function FormDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  size = 'normal',
  closeButtonOnComputer = true,
  onCloseAutoFocus,
  children,
}: FormDialogProps) {
  const { t } = useTranslation();
  useCloseOnBack({ open });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className={`${fillsThePhoneScreen} ${footerStaysAtTheBottomOfThePhone} sm:max-h-[calc(100dvh-2rem)] sm:overflow-y-auto ${computerWidth[size]}`}
      >
        <DialogHeader className="max-sm:border-b max-sm:py-3 max-sm:pr-14 max-sm:pl-4">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        <div className="max-sm:flex max-sm:min-h-0 max-sm:flex-1 max-sm:flex-col max-sm:gap-4 max-sm:overflow-y-auto max-sm:px-4 max-sm:has-[[data-slot=dialog-footer]]:scroll-pb-44 max-sm:not-has-[[data-slot=dialog-footer]]:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:[&>*:has([data-slot=dialog-footer])]:flex-1 max-sm:pt-4 sm:contents">
          {children}
        </div>
        <div className="shrink-0 empty:hidden sm:hidden max-sm:px-4 max-sm:pb-2">
          <ApiStatusMessage />
        </div>
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className={`absolute top-2 right-2 ${closeButtonOnComputer ? '' : 'sm:hidden'}`}
          >
            <XIcon aria-hidden="true" />
            <span className="sr-only">{t('dialog.close')}</span>
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
