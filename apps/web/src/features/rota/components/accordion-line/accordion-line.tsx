import type { ReactNode } from 'react';
import { Accordion } from '@/components/accordion/accordion';
import { AccordionContent } from '@/components/accordion-content/accordion-content';
import { AccordionItem } from '@/components/accordion-item/accordion-item';
import { AccordionTrigger } from '@/components/accordion-trigger/accordion-trigger';

const oneLine = 'min-w-0 truncate';

const tones = {
  warning: { item: 'warning-line', trigger: 'line', label: undefined, content: 'plain' },
  needsCover: { item: 'needs-cover-line', trigger: 'line', label: undefined, content: 'plain' },
  warningBox: { item: 'warning-box', trigger: 'box', label: oneLine, content: 'plain' },
  warningBoxUnderList: { item: 'warning-box-under-list', trigger: 'box', label: oneLine, content: 'list-above' },
  plainBox: { item: 'box', trigger: 'box', label: oneLine, content: 'plain' },
} as const;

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
      <AccordionItem value="line" look={tones[tone].item}>
        <AccordionTrigger look={tones[tone].trigger}>
          <span className="flex min-w-0 items-center gap-2">
            {icon}
            <span className={tones[tone].label}>{label}</span>
          </span>
        </AccordionTrigger>
        <AccordionContent look={tones[tone].content}>{children}</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
