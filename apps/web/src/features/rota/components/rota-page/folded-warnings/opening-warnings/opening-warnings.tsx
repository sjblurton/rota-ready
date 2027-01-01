import type { ReactNode } from 'react';
import { AccordionLine } from '@/features/rota/components/accordion-line/accordion-line';
import { WarningIcon } from '../warning-icon/warning-icon';
import { UpwardWarnings } from './upward-warnings/upward-warnings';

type OpeningWarningsProps = { opens: 'below' | 'above'; label: string; children: ReactNode };

export function OpeningWarnings({ opens, label, children }: OpeningWarningsProps) {
  if (opens === 'above') {
    return <UpwardWarnings label={label}>{children}</UpwardWarnings>;
  }
  return (
    <AccordionLine tone="warningBox" icon={<WarningIcon />} label={label}>
      {children}
    </AccordionLine>
  );
}
