import type { ComponentProps } from 'react';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';

export function FullSizeButton({ className, ...buttonProps }: ComponentProps<typeof Button>) {
  return (
    <Button
      className={cn('max-lg:h-auto max-lg:min-h-12.5 max-lg:px-5 max-lg:text-base max-lg:font-semibold', className)}
      {...buttonProps}
    />
  );
}
