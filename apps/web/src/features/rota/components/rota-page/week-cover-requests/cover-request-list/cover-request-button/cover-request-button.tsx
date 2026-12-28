import { ChevronRight, Hand } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/shadcn/components/ui/button';

type CoverRequestButtonProps = Omit<ComponentProps<'button'>, 'children' | 'className'> & { label: string };

export function CoverRequestButton({ label, ...buttonProps }: CoverRequestButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="h-auto min-h-11 w-full justify-start gap-2 rounded-sm px-3 py-2 text-left text-base font-semibold whitespace-normal hover:bg-needs-cover-foreground/15 hover:text-needs-cover-foreground"
      {...buttonProps}
    >
      <Hand aria-hidden="true" />
      <span className="min-w-0 flex-1 wrap-anywhere">{label}</span>
      <ChevronRight aria-hidden="true" />
    </Button>
  );
}
