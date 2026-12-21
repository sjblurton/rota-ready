import type { ReactNode } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';

const tones = {
  plain: { item: 'rounded-sm border px-3 not-last:border-b', trigger: '' },
  info: {
    item: 'rounded-sm border border-info-border bg-info px-3 text-info-foreground',
    trigger: '**:data-[slot=accordion-trigger-icon]:text-info-foreground',
  },
  warning: {
    item: 'rounded-sm border border-warning-border bg-warning px-3 text-warning-foreground',
    trigger: '**:data-[slot=accordion-trigger-icon]:text-warning-foreground',
  },
} as const;

interface AccordionLineProps {
  tone: keyof typeof tones;
  icon?: ReactNode;
  label: ReactNode;
  children: ReactNode;
}

export function AccordionLine({ tone, icon, label, children }: AccordionLineProps) {
  const { item, trigger } = tones[tone];
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="line" className={item}>
        <AccordionTrigger className={`min-h-11 items-center ${trigger}`}>
          <span className="flex items-center gap-2">
            {icon}
            {label}
          </span>
        </AccordionTrigger>
        <AccordionContent className="h-auto">{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
