import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';

interface RotaActionButtonProps extends Omit<ComponentProps<typeof Button>, 'size' | 'variant' | 'className'> {
  emphasis?: 'main' | 'secondary';
}

export function RotaActionButton({ emphasis = 'main', ...props }: RotaActionButtonProps) {
  const isPhone = usePhoneLayout();
  const variant = emphasis === 'main' ? 'default' : 'outline';

  if (isPhone) {
    return <Button {...props} variant={variant} size="lg" className="h-12.5 flex-1 text-base font-semibold" />;
  }
  return <Button {...props} variant={variant} size="sm" />;
}
