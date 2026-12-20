import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/features/rota/hooks/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';

type RotaActionButtonProps = Omit<ComponentProps<typeof Button>, 'size' | 'variant' | 'className'>;

export function RotaActionButton(props: RotaActionButtonProps) {
  const isPhone = usePhoneLayout();

  if (isPhone) {
    return <Button {...props} size="lg" className="h-11 flex-1 text-base" />;
  }
  return <Button {...props} size="sm" />;
}
