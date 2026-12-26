import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogHeader as ShadcnDialogHeader } from '@/shadcn/components/ui/dialog';

type DialogSpace = 'normal' | 'roomy';

const phoneLayouts: Record<DialogSpace, string> = {
  normal: 'min-h-14 justify-center border-b py-4 pr-4 pl-14',
  roomy: 'min-h-14 justify-center border-b py-4 pr-5 pl-14',
};

interface DialogHeaderProps extends Omit<ComponentProps<typeof ShadcnDialogHeader>, 'className'> {
  space?: DialogSpace;
}

export function DialogHeader({ space = 'normal', ...props }: DialogHeaderProps) {
  const isPhone = usePhoneLayout();
  return <ShadcnDialogHeader className={isPhone ? phoneLayouts[space] : ''} {...props} />;
}
