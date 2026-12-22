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
import { useCloseOnBack } from '@/lib/close-on-back/close-on-back';

type FormDialogSize = 'normal' | 'wide' | 'widest';

interface FormDialogProps {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  trigger?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  size?: FormDialogSize;
  closeButtonOnComputer?: boolean;
  fullScreenUntil?: FormDialogFullScreenUntil;
  onCloseAutoFocus?: (event: Event) => void;
  children: ReactNode;
}

type FormDialogFullScreenUntil = 'sm' | 'lg';

const fullScreen: Record<
  FormDialogFullScreenUntil,
  {
    content: string;
    header: string;
    body: string;
    status: string;
    closeOnComputer: string;
    width: Record<FormDialogSize, string>;
  }
> = {
  sm: {
    content:
      'max-sm:inset-0 max-sm:flex max-sm:h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:flex-col max-sm:gap-0 max-sm:rounded-none max-sm:p-0 max-sm:ring-0 max-sm:**:data-[slot=dialog-footer]:sticky max-sm:**:data-[slot=dialog-footer]:mt-auto max-sm:**:data-[slot=dialog-footer]:bottom-0 max-sm:**:data-[slot=dialog-footer]:mb-0 max-sm:**:data-[slot=dialog-footer]:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:**:data-[slot=dialog-footer]:rounded-none max-sm:**:data-[slot=dialog-footer]:bg-muted sm:max-h-[calc(100dvh-2rem)] sm:overflow-y-auto',
    header: 'max-sm:border-b max-sm:py-3 max-sm:pr-14 max-sm:pl-4',
    body: 'max-sm:flex max-sm:min-h-0 max-sm:flex-1 max-sm:flex-col max-sm:gap-4 max-sm:overflow-y-auto max-sm:px-4 max-sm:has-[[data-slot=dialog-footer]]:scroll-pb-44 max-sm:not-has-[[data-slot=dialog-footer]]:pb-[max(1rem,env(safe-area-inset-bottom))] max-sm:[&>*:has([data-slot=dialog-footer])]:flex-1 max-sm:pt-4 max-sm:*:shrink-0 sm:contents',
    status: 'shrink-0 empty:hidden sm:hidden max-sm:px-4 max-sm:pb-2',
    closeOnComputer: 'sm:hidden',
    width: { normal: '', wide: 'sm:max-w-xl', widest: 'sm:max-w-2xl' },
  },
  lg: {
    content:
      'max-lg:inset-0 max-lg:flex max-lg:h-dvh max-lg:max-w-none! max-lg:translate-x-0 max-lg:translate-y-0 max-lg:flex-col max-lg:gap-0 max-lg:rounded-none max-lg:p-0 max-lg:ring-0 max-lg:**:data-[slot=dialog-footer]:sticky max-lg:**:data-[slot=dialog-footer]:mt-auto max-lg:**:data-[slot=dialog-footer]:bottom-0 max-lg:**:data-[slot=dialog-footer]:mb-0 max-lg:**:data-[slot=dialog-footer]:pb-[max(1rem,env(safe-area-inset-bottom))] max-lg:**:data-[slot=dialog-footer]:rounded-none max-lg:**:data-[slot=dialog-footer]:bg-muted lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto',
    header: 'max-lg:border-b max-lg:py-3 max-lg:pr-14 max-lg:pl-4',
    body: 'max-lg:flex max-lg:min-h-0 max-lg:flex-1 max-lg:flex-col max-lg:gap-4 max-lg:overflow-y-auto max-lg:px-4 max-lg:has-[[data-slot=dialog-footer]]:scroll-pb-44 max-lg:not-has-[[data-slot=dialog-footer]]:pb-[max(1rem,env(safe-area-inset-bottom))] max-lg:[&>*:has([data-slot=dialog-footer])]:flex-1 max-lg:pt-4 max-lg:*:shrink-0 lg:contents',
    status: 'shrink-0 empty:hidden lg:hidden max-lg:px-4 max-lg:pb-2',
    closeOnComputer: 'lg:hidden',
    width: { normal: '', wide: 'lg:max-w-xl', widest: 'lg:max-w-2xl' },
  },
};

export function FormDialog({
  open,
  onOpenChange,
  trigger,
  title,
  description,
  size = 'normal',
  closeButtonOnComputer = true,
  fullScreenUntil = 'sm',
  onCloseAutoFocus,
  children,
}: FormDialogProps) {
  const { t } = useTranslation();
  const screen = fullScreen[fullScreenUntil];
  useCloseOnBack({ open });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className={`${screen.content} ${screen.width[size]}`}
      >
        <DialogHeader className={screen.header}>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        <div className={screen.body}>{children}</div>
        <div className={screen.status}>
          <ApiStatusMessage />
        </div>
        <DialogClose asChild>
          <Button
            variant="ghost"
            size="icon-sm"
            className={`absolute top-2 right-2 ${closeButtonOnComputer ? '' : screen.closeOnComputer}`}
          >
            <XIcon aria-hidden="true" />
            <span className="sr-only">{t('dialog.close')}</span>
          </Button>
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}
