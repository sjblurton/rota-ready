import type { ComponentProps } from 'react';
import { Button } from '@/shadcn/components/ui/button';
import { cn } from '@/shadcn/lib/utils';

export function DayHeadButton({ className, ...buttonProps }: ComponentProps<'button'>) {
  return (
    <Button
      type="button"
      variant="ghost"
      className={cn(
        'h-auto min-h-11 w-full flex-col justify-start gap-0 rounded-md p-0 text-[length:inherit] font-[inherit] whitespace-normal hover:bg-foreground/10',
        className,
      )}
      {...buttonProps}
    />
  );
}
