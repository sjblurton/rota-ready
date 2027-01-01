import type { ReactNode } from 'react';
import { AccordionLine } from '@/features/rota/components/accordion-line/accordion-line';
import { WarningIcon } from '../warning-icon/warning-icon';
import { useOpenWhileFocused } from './use-open-while-focused/use-open-while-focused';

export function UpwardWarnings({ label, children }: { label: string; children: ReactNode }) {
  const { isOpen, setIsOpen, focusProps } = useOpenWhileFocused();
  return (
    <div className="outline-none" {...focusProps}>
      <AccordionLine
        tone="warningBoxUnderList"
        icon={<WarningIcon />}
        label={label}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      >
        {children}
      </AccordionLine>
    </div>
  );
}
