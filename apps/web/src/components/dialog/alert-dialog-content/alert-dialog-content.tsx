import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { AlertDialogContent as ShadcnAlertDialogContent } from '@/shadcn/components/ui/alert-dialog';

const phoneBox = [
  'flex! max-h-[85dvh] w-[min(340px,calc(100vw-32px))] max-w-none! flex-col rounded-[14px] p-5',
  '**:data-[slot=alert-dialog-header]:place-items-start **:data-[slot=alert-dialog-header]:text-left',
  '**:data-[slot=alert-dialog-footer]:mx-0 **:data-[slot=alert-dialog-footer]:mb-0 **:data-[slot=alert-dialog-footer]:flex-row **:data-[slot=alert-dialog-footer]:gap-2.5',
  '**:data-[slot=alert-dialog-footer]:border-0 **:data-[slot=alert-dialog-footer]:bg-transparent **:data-[slot=alert-dialog-footer]:p-0 **:data-[slot=alert-dialog-footer]:pt-1',
  '[&_[data-slot=alert-dialog-footer]_button]:min-h-[50px] [&_[data-slot=alert-dialog-footer]_button]:flex-1 [&_[data-slot=alert-dialog-footer]_button]:font-semibold',
  '[&_[data-slot=alert-dialog-footer]>*:last-child]:flex-[2]',
].join(' ');

export function AlertDialogContent({ className = '', ...props }: ComponentProps<typeof ShadcnAlertDialogContent>) {
  const isPhone = usePhoneLayout();
  return <ShadcnAlertDialogContent className={`${isPhone ? phoneBox : ''} ${className}`} {...props} />;
}
