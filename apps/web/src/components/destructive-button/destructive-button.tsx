import type { ComponentProps } from 'react';
import { destructiveLooks } from '@/components/destructive-looks/destructive-looks';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { Button } from '@/shadcn/components/ui/button';

type DestructiveButtonProps = Omit<ComponentProps<typeof Button>, 'variant'>;

export function DestructiveButton({ className = '', ...buttonProps }: DestructiveButtonProps) {
  const look = usePhoneLayout() ? destructiveLooks.phone : destructiveLooks.computer;
  return <Button {...buttonProps} variant={look.variant} className={`${look.className} ${className}`} />;
}
