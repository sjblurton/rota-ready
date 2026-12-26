import type { ReactNode } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';

interface AccordionLineProps {
  icon?: ReactNode;
  label: ReactNode;
  children: ReactNode;
}

export function AccordionLine({ icon, label, children }: AccordionLineProps) {
  return (
    <Accordion type="single" collapsible>
      <AccordionItem value="line" className="bg-warning px-4 text-warning-foreground">
        <AccordionTrigger className="min-h-11 items-center justify-start text-base font-semibold **:data-[slot=accordion-trigger-icon]:hidden">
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
