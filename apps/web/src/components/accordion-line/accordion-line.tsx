import type { ReactNode } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';

const tones = {
  plain: { item: 'rounded-sm border px-3 not-last:border-b', trigger: '' },
  warning: {
    item: 'bg-warning px-4 text-warning-foreground',
    trigger: 'justify-start text-base font-semibold **:data-[slot=accordion-trigger-icon]:hidden',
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
