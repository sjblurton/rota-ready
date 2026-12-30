import type { ComponentProps } from 'react';
import { bigButtonLooks } from '@/components/big-button-looks/big-button-looks';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';

export function BigButton({ className, ...buttonProps }: ComponentProps<typeof Button>) {
  return <Button size={bigButtonLooks.size} className={cn(bigButtonLooks.className, className)} {...buttonProps} />;
}
