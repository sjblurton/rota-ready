import type { ComponentProps } from 'react';
import { AccordionTrigger as ShadcnAccordionTrigger } from '@/shadcn/components/ui/accordion';

type AccordionTriggerLook = 'plain' | 'section' | 'summary' | 'spaced-summary' | 'tall-summary' | 'line' | 'box';

const looks: Record<AccordionTriggerLook, string> = {
  plain: '',
  section: 'items-center gap-4 rounded-none px-4 py-3 hover:bg-muted/50 hover:no-underline',
  summary: 'items-center py-2 font-normal hover:no-underline',
  'spaced-summary': 'items-center gap-2 py-2 font-normal hover:no-underline',
  'tall-summary': 'min-h-16 items-center gap-2 py-2 font-normal hover:no-underline',
  line: 'min-h-11 items-center justify-start text-base font-semibold **:data-[slot=accordion-trigger-icon]:hidden',
  box: 'h-11 min-w-0 items-center gap-2 py-0 hover:no-underline',
};

interface AccordionTriggerProps extends Omit<ComponentProps<typeof ShadcnAccordionTrigger>, 'className'> {
  look?: AccordionTriggerLook;
}

export function AccordionTrigger({ look = 'plain', ...props }: AccordionTriggerProps) {
  return <ShadcnAccordionTrigger className={looks[look]} {...props} />;
}
