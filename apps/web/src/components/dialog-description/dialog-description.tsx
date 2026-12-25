import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogDescription as ShadcnDialogDescription } from '@/shadcn/components/ui/dialog';

type DialogDescriptionLook = 'note' | 'lead';

interface DialogDescriptionProps extends Omit<ComponentProps<typeof ShadcnDialogDescription>, 'className'> {
  look?: DialogDescriptionLook;
}

export function DialogDescription({ look = 'note', ...props }: DialogDescriptionProps) {
  const isPhone = usePhoneLayout();
  const isPhoneLead = isPhone && look === 'lead';
  return (
    <ShadcnDialogDescription
      className={isPhoneLead ? 'text-base leading-relaxed break-words text-foreground' : 'break-words'}
      {...props}
    />
  );
}
