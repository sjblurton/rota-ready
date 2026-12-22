import { ArrowLeftIcon, XIcon } from 'lucide-react';
import { use, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { DialogDepthContext } from './dialog-depth-context/dialog-depth-context';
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
  const depth = use(DialogDepthContext);
  const screen = dialogScreen(isPhone);
  useCloseOnBack({ open });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={onCloseAutoFocus}
        className={`${screen.content} ${isPhone ? '' : computerWidth[size]}`}
      >
        {isPhone ? (
          <DialogHeader className="flex-row items-center gap-2 border-b px-4 py-2.5">
            {depth > 0 && (
              <DialogClose asChild>
                <Button variant="ghost" className="size-11 shrink-0 p-0">
                  <ArrowLeftIcon aria-hidden="true" className="size-6" />
                  <span className="sr-only">{t('dialog.back')}</span>
                </Button>
              </DialogClose>
            )}
            <DialogTitle className="min-w-0 flex-1 text-xl leading-tight font-semibold break-words">
              {title}
            </DialogTitle>
            <DialogClose asChild>
              <Button variant="ghost" className="size-11 shrink-0 p-0">
                <XIcon aria-hidden="true" className="size-6" />
                <span className="sr-only">{t('dialog.close')}</span>
              </Button>
            </DialogClose>
          </DialogHeader>
        ) : (
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription className="break-words">{description}</DialogDescription>
          </DialogHeader>
        )}
        <div className={screen.body}>
          {isPhone && (
            <DialogDescription className="text-sm break-words text-muted-foreground">{description}</DialogDescription>
          )}
          <DialogDepthContext value={depth + 1}>{children}</DialogDepthContext>
        </div>
        <div className={screen.status}>
          <ApiStatusMessage />
        </div>
        {!isPhone && closeButtonOnComputer && (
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
