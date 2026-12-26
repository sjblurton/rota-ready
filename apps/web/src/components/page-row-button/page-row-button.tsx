import { ChevronRightIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { Button } from '@/shadcn/components/ui/button';

interface PageRowButtonProps extends Omit<ComponentProps<'button'>, 'className' | 'children'> {
  heading: string;
  summary?: ReactNode;
}

export function PageRowButton({ heading, summary, ...buttonProps }: PageRowButtonProps) {
  return (
    <Button
      {...buttonProps}
      variant="ghost"
      className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold wrap-anywhere">{heading}</span>
        {summary !== undefined && <span className="text-sm wrap-anywhere text-muted-foreground">{summary}</span>}
      </span>
      <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
    </Button>
  );
}
