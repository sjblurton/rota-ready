import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogHeader as ShadcnDialogHeader } from '@/shadcn/components/ui/dialog';

const phoneLayout = 'min-h-14 justify-center border-b py-2 pr-16 pl-4';

export function DialogHeader(props: Omit<ComponentProps<typeof ShadcnDialogHeader>, 'className'>) {
  const isPhone = usePhoneLayout();
  return <ShadcnDialogHeader className={isPhone ? phoneLayout : ''} {...props} />;
}
