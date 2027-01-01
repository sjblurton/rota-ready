import { ArrowLeftIcon, XIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { HoldOpen } from '@/components/hold-open/hold-open';
import { computerBox } from '@/lib/computer-box/computer-box';
import { useHoldOpen } from '@/lib/hold-open/hold-open';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose, DialogContent as ShadcnDialogContent } from '@/shadcn/components/ui/dialog';

type DialogSize = 'normal' | 'medium' | 'wide' | 'widest';

const computerWidth: Record<DialogSize, string> = {
  normal: '',
  medium: 'sm:max-w-md',
  wide: 'sm:max-w-xl',
  widest: 'sm:max-w-2xl',
};

const phoneBox = [
  'inset-0 flex h-dvh w-full max-w-none! translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none bg-background p-0 ring-0',
  'data-open:animate-none data-closed:animate-none',
  '[&>*:has([data-dialog-footer])]:flex [&>*:has([data-dialog-footer])]:min-h-0 [&>*:has([data-dialog-footer])]:flex-1 [&>*:has([data-dialog-footer])]:flex-col [&>*:has([data-dialog-footer])]:gap-0',
].join(' ');

const pinnedFooterRoom = 'has-[[data-pinned-footer]]:scroll-pb-36';
const steadyWidth = 'has-[[data-keeps-height]]:[scrollbar-gutter:stable]';

function focusTheTitle(event: Event) {
  const dialog = event.currentTarget;
  const title = dialog instanceof HTMLElement && dialog.querySelector<HTMLElement>('[data-slot="dialog-title"]');
  if (!title) {
    return;
  }
  event.preventDefault();
  title.focus();
}

function stayOpen(event: Event) {
  event.preventDefault();
}

const stayOpenHandlers = { onEscapeKeyDown: stayOpen, onInteractOutside: stayOpen };

interface DialogContentProps extends Omit<ComponentProps<typeof ShadcnDialogContent>, 'className' | 'showCloseButton'> {
  size?: DialogSize;
  closeDisabled?: boolean;
}

export function DialogContent({ size = 'normal', closeDisabled = false, children, ...props }: DialogContentProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { isHeld, countHolds } = useHoldOpen();
  const isKeptOpen = closeDisabled || isHeld;
  const box = isPhone ? phoneBox : `${computerBox} ${pinnedFooterRoom} ${steadyWidth} ${computerWidth[size]}`;

  return (
    <ShadcnDialogContent
      showCloseButton={false}
      className={box}
      {...(isPhone && { onOpenAutoFocus: focusTheTitle })}
      {...(isKeptOpen && stayOpenHandlers)}
      {...props}
    >
      <HoldOpen isHeld={isKeptOpen} countHolds={countHolds}>
        {children}
      </HoldOpen>
      {isPhone && (
        <div
          data-dialog-api-status
          className="shrink-0 px-4 pb-2 empty:hidden [body:has([data-question-api-status])_&]:hidden"
        >
          <ApiStatusMessage />
        </div>
      )}
      <DialogClose asChild disabled={isKeptOpen}>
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
