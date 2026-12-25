import { ArrowLeftIcon, XIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogContent as ShadcnDialogContent } from '@/shadcn/components/ui/dialog';

type OutsideEvent = Parameters<NonNullable<ComponentProps<typeof ShadcnDialogContent>['onInteractOutside']>>[0];

function isOnAToast({ target }: OutsideEvent) {
  return target instanceof Element && target.closest('[data-sonner-toast]') !== null;
}

type DialogSize = 'normal' | 'medium' | 'wide' | 'widest';

const computerWidth: Record<DialogSize, string> = {
  normal: '',
  medium: 'sm:max-w-md',
  wide: 'sm:max-w-xl',
  widest: 'sm:max-w-2xl',
};

const phoneBox = [
  'inset-0 flex h-dvh w-full max-w-none! translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0',
  'data-open:animate-none data-closed:animate-none',
  '[&>*:has([data-dialog-footer])]:flex [&>*:has([data-dialog-footer])]:min-h-0 [&>*:has([data-dialog-footer])]:flex-1 [&>*:has([data-dialog-footer])]:flex-col [&>*:has([data-dialog-footer])]:gap-0',
].join(' ');

const computerBox = 'max-h-[calc(100dvh-2rem)] overflow-y-auto';

interface DialogContentProps extends Omit<ComponentProps<typeof ShadcnDialogContent>, 'className' | 'showCloseButton'> {
  size?: DialogSize;
}

export function DialogContent({ size = 'normal', children, onInteractOutside, ...props }: DialogContentProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const box = isPhone ? phoneBox : `${computerBox} ${computerWidth[size]}`;

  function stayOpenForAToast(event: OutsideEvent) {
    if (isOnAToast(event)) {
      event.preventDefault();
    }
    onInteractOutside?.(event);
  }

  return (
    <ShadcnDialogContent showCloseButton={false} className={box} onInteractOutside={stayOpenForAToast} {...props}>
      {children}
      {isPhone && (
        <div className="shrink-0 px-4 pb-2 empty:hidden">
          <ApiStatusMessage />
        </div>
      )}
      <DialogClose asChild>
        {isPhone ? (
          <Button variant="ghost" className="absolute top-1.5 left-1.5 size-11 p-0">
            <ArrowLeftIcon aria-hidden="true" className="size-6" />
            <span className="sr-only">{t('dialog.back')}</span>
          </Button>
        ) : (
          <Button variant="ghost" size="icon-sm" className="absolute top-2 right-2">
            <XIcon aria-hidden="true" />
            <span className="sr-only">{t('dialog.close')}</span>
          </Button>
        )}
      </DialogClose>
    </ShadcnDialogContent>
  );
}
