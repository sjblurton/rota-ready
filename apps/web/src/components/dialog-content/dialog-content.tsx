import { XIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogContent as ShadcnDialogContent } from '@/shadcn/components/ui/dialog';

type DialogSize = 'normal' | 'wide' | 'widest';

const computerWidth: Record<DialogSize, string> = {
  normal: '',
  wide: 'sm:max-w-xl',
  widest: 'sm:max-w-2xl',
};

const phoneBox = [
  'inset-0 flex h-dvh w-full max-w-none! translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0',
  'data-open:animate-none data-closed:animate-none',
  '**:data-[slot=dialog-header]:min-h-14 **:data-[slot=dialog-header]:justify-center **:data-[slot=dialog-header]:border-b **:data-[slot=dialog-header]:py-2 **:data-[slot=dialog-header]:pr-16 **:data-[slot=dialog-header]:pl-4',
  '**:data-[slot=dialog-title]:text-xl **:data-[slot=dialog-title]:leading-tight **:data-[slot=dialog-title]:font-semibold **:data-[slot=dialog-title]:break-words',
  '[&>*:has([data-slot=dialog-footer])]:flex [&>*:has([data-slot=dialog-footer])]:min-h-0 [&>*:has([data-slot=dialog-footer])]:flex-1 [&>*:has([data-slot=dialog-footer])]:flex-col [&>*:has([data-slot=dialog-footer])]:gap-0',
  '**:data-[slot=dialog-footer]:mx-0 **:data-[slot=dialog-footer]:mt-auto **:data-[slot=dialog-footer]:mb-0 **:data-[slot=dialog-footer]:flex-row **:data-[slot=dialog-footer]:flex-wrap **:data-[slot=dialog-footer]:gap-2.5',
  '**:data-[slot=dialog-footer]:rounded-none **:data-[slot=dialog-footer]:border-t **:data-[slot=dialog-footer]:bg-background',
  '**:data-[slot=dialog-footer]:pt-3 **:data-[slot=dialog-footer]:pr-4 **:data-[slot=dialog-footer]:pb-[max(1rem,env(safe-area-inset-bottom))] **:data-[slot=dialog-footer]:pl-4',
  '[&_[data-slot=dialog-footer]>button]:min-h-[50px] [&_[data-slot=dialog-footer]>button]:flex-1 [&_[data-slot=dialog-footer]>button]:font-semibold [&_[data-slot=dialog-footer]>button:last-child]:flex-[2]',
].join(' ');

const computerBox = 'max-h-[calc(100dvh-2rem)] overflow-y-auto';

interface DialogContentProps extends Omit<ComponentProps<typeof ShadcnDialogContent>, 'showCloseButton'> {
  size?: DialogSize;
}

export function DialogContent({ className = '', size = 'normal', children, ...props }: DialogContentProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const box = isPhone ? phoneBox : `${computerBox} ${computerWidth[size]}`;
  const closeButton = isPhone ? 'absolute top-1.5 right-2 size-11 p-0' : 'absolute top-2 right-2';

  return (
    <ShadcnDialogContent showCloseButton={false} className={`${box} ${className}`} {...props}>
      {children}
      {isPhone && (
        <div className="shrink-0 px-4 pb-2 empty:hidden">
          <ApiStatusMessage />
        </div>
      )}
      <DialogClose asChild>
        <Button variant="ghost" size={isPhone ? 'default' : 'icon-sm'} className={closeButton}>
          <XIcon aria-hidden="true" className={isPhone ? 'size-6' : ''} />
          <span className="sr-only">{t('dialog.close')}</span>
        </Button>
      </DialogClose>
    </ShadcnDialogContent>
  );
}
