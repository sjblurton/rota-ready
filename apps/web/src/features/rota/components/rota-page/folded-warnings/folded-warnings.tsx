import type { ReactNode } from 'react';
import { AccordionLine } from '@/features/rota/components/accordion-line/accordion-line';
import { useFitsOnOneLine } from './use-fits-on-one-line/use-fits-on-one-line';
import { UpwardWarnings } from './upward-warnings/upward-warnings';
import { WarningIcon } from './warning-icon/warning-icon';
import { WarningRuler } from './warning-ruler/warning-ruler';

interface FoldedWarningsProps {
  label: string;
  only?: { words: string; line: ReactNode } | undefined;
  children: ReactNode;
  opens?: 'below' | 'above';
}

export function FoldedWarnings({ label, only, children, opens = 'below' }: FoldedWarningsProps) {
  const { measure, fits } = useFitsOnOneLine();
  const opening =
    opens === 'above' ? (
      <UpwardWarnings label={label}>{children}</UpwardWarnings>
    ) : (
      <AccordionLine tone="warningBox" icon={<WarningIcon />} label={label}>
        {children}
      </AccordionLine>
    );
  return (
    <div className="relative">
      {only && <WarningRuler ref={measure} words={only.words} />}
      {only && fits ? (
        <div className="flex h-11.5 items-center gap-2 rounded-sm border border-warning-border bg-warning px-3 text-sm text-warning-foreground">
          <WarningIcon />
          {only.line}
        </div>
      ) : (
        opening
      )}
    </div>
  );
}
