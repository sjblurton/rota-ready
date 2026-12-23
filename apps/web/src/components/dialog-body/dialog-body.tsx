import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

const phoneLayout = [
  'min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4 text-base [&_input]:text-base [&_textarea]:text-base',
  '[&:not(:has(~[data-slot=dialog-footer]))]:pb-[max(1rem,env(safe-area-inset-bottom))]',
].join(' ');

export function DialogBody({ className = '', ...props }: ComponentProps<'div'>) {
  const isPhone = usePhoneLayout();
  const layout = isPhone ? phoneLayout : '';
  return <div data-slot="dialog-body" className={`flex flex-col gap-4 ${layout} ${className}`} {...props} />;
}
