import { XIcon } from 'lucide-react';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { usePhoneLayout } from '@/hooks/phone-layout/phone-layout';
import { dialogScreen } from '@/utils/dialog-screen/dialog-screen';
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
import { useCloseOnBack } from '@/hooks/close-on-back/close-on-back';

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
  const isPhone = usePhoneLayout();
  const screen = dialogScreen(isPhone);
  const isCloseShown = isPhone || closeButtonOnComputer;
  useCloseOnBack({ open });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className={`${screen.content} ${isPhone ? '' : computerWidth[size]}`}
      >
        <DialogHeader className={screen.header}>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        <div className={screen.body}>{children}</div>
        <div className={screen.status}>
          <ApiStatusMessage />
        </div>
        {isCloseShown && (
          <DialogClose asChild>
            <Button variant="ghost" size="icon-sm" className="absolute top-2 right-2">
              <XIcon aria-hidden="true" />
              <span className="sr-only">{t('dialog.close')}</span>
            </Button>
          </DialogClose>
        )}
      </DialogContent>
    </Dialog>
  );
}
