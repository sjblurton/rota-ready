import type { ComponentProps } from 'react';
import { AccordionContent as ShadcnAccordionContent } from '@/shadcn/components/ui/accordion';
import { cn } from '@/shadcn/lib/utils';

type AccordionContentLook = 'plain' | 'section' | 'fields' | 'close-fields' | 'list-above';

const looks: Record<AccordionContentLook, string> = {
  plain: '',
  section: 'border-t px-4 pt-4 pb-4',
  fields: 'flex flex-col gap-4 pt-1',
  'close-fields': 'flex flex-col gap-3 pt-1',
  'list-above':
    'absolute inset-x-0 bottom-full z-10 mb-1 max-h-[min(40dvh,16rem)] overflow-y-auto rounded-sm border border-warning-border bg-warning px-3 py-2.5 shadow-md',
};

interface AccordionContentProps extends Omit<ComponentProps<typeof ShadcnAccordionContent>, 'className'> {
  look?: AccordionContentLook;
}

export function AccordionContent({ look = 'plain', ...props }: AccordionContentProps) {
  return <ShadcnAccordionContent className={cn('h-auto', looks[look])} {...props} />;
}
