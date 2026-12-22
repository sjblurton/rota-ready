import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

export function DialogMoreActions({ className = '', ...props }: ComponentProps<'div'>) {
  const isPhone = usePhoneLayout();
  const layout = isPhone
    ? 'order-first flex w-full basis-full flex-col gap-3 [&_button]:min-h-12 [&_button]:w-full'
    : 'mr-auto flex gap-2';
  return <div data-slot="dialog-more-actions" className={`${layout} ${className}`} {...props} />;
}
