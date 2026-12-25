import type { ComponentProps } from 'react';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';

export function BigButton({ className, ...buttonProps }: ComponentProps<typeof Button>) {
  return (
    <Button
      size="lg"
      className={cn('h-auto min-h-16 w-full text-lg font-semibold whitespace-normal', className)}
      {...buttonProps}
    />
  );
}
