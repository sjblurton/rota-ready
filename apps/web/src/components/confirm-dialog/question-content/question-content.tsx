import { AlertDialog as AlertDialogPrimitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { computerBox } from '@/lib/computer-box/computer-box';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { AlertDialogContent, AlertDialogOverlay, AlertDialogPortal } from '@/shadcn/components/ui/alert-dialog';

const phoneDim = 'bg-black/50 supports-backdrop-filter:backdrop-blur-none';

const phoneBox = [
  'fixed top-1/2 left-1/2 z-50 flex w-[min(340px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 flex-col',
  'max-h-[calc(100dvh-32px)] overflow-y-auto rounded-xl bg-popover p-5 text-popover-foreground outline-none',
  'duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
  'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
].join(' ');

export function QuestionContent(props: Omit<ComponentProps<typeof AlertDialogPrimitive.Content>, 'className'>) {
  const isPhone = usePhoneLayout();

  if (!isPhone) {
    return <AlertDialogContent className={computerBox} {...props} />;
  }
  return (
    <AlertDialogPortal>
      <AlertDialogOverlay className={phoneDim} />
      <AlertDialogPrimitive.Content className={phoneBox} {...props} />
    </AlertDialogPortal>
  );
}
