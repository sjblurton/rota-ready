import type { ReactNode } from 'react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shadcn/components/ui/accordion';
import { cn } from '@/shadcn/lib/utils';

const tones = {
  warning: 'bg-warning text-warning-foreground',
  needsCover: 'bg-needs-cover text-needs-cover-foreground',
};

interface AccordionLineProps {
  tone: keyof typeof tones;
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
      <AccordionItem value="line" className={cn('px-4', tones[tone])}>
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
