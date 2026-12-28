import type { ReactNode } from 'react';
import { Accordion } from '@/components/accordion/accordion';
import { AccordionContent } from '@/components/accordion-content/accordion-content';
import { AccordionItem } from '@/components/accordion-item/accordion-item';
import { AccordionTrigger } from '@/components/accordion-trigger/accordion-trigger';

const itemLooks = {
  warning: 'warning-line',
  needsCover: 'needs-cover-line',
} as const;

interface AccordionLineProps {
  tone: keyof typeof itemLooks;
  icon?: ReactNode;
  label: ReactNode;
  isOpen?: boolean;
  onOpenChange?: (isOpen: boolean) => void;
  children: ReactNode;
}

export function AccordionLine({ tone, icon, label, isOpen, onOpenChange, children }: AccordionLineProps) {
  const controlled = isOpen !== undefined && {
    value: isOpen ? 'line' : '',
    onValueChange: (value: string) => onOpenChange?.(value === 'line'),
  };
  return (
    <Accordion type="single" collapsible {...controlled}>
      <AccordionItem value="line" look={itemLooks[tone]}>
        <AccordionTrigger look="line">
          <span className="flex items-center gap-2">
            {icon}
            {label}
          </span>
        </AccordionTrigger>
        <AccordionContent>{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
