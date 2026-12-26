import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogTitle as ShadcnDialogTitle } from '@/shadcn/components/ui/dialog';

const phoneLayout = [
  'text-xl leading-tight font-semibold break-words',
  'rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring',
].join(' ');

export function DialogTitle(props: Omit<ComponentProps<typeof ShadcnDialogTitle>, 'className'>) {
  const isPhone = usePhoneLayout();
  return <ShadcnDialogTitle className={isPhone ? phoneLayout : ''} {...(isPhone && { tabIndex: -1 })} {...props} />;
}
