import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { AccordionLine } from '@/features/rota/components/rota-page/accordion-line/accordion-line';
import { useFitsOnOneLine } from './use-fits-on-one-line/use-fits-on-one-line';
import { WarningRuler } from './warning-ruler/warning-ruler';

interface FoldedWarningsProps {
  label: string;
  only?: { words: string; line: ReactNode } | undefined;
  children: ReactNode;
}

export function FoldedWarnings({ label, only, children }: FoldedWarningsProps) {
  const { measure, fits } = useFitsOnOneLine();
  const icon = <TriangleAlert aria-hidden="true" className="size-4 shrink-0" />;
  return (
    <div className="relative">
      {only && <WarningRuler ref={measure} words={only.words} />}
      {only && fits ? (
        <div className="flex h-11.5 items-center gap-2 rounded-sm border border-warning-border bg-warning px-3 text-sm text-warning-foreground">
          {icon}
          {only.line}
        </div>
      ) : (
        <AccordionLine tone="warningBox" icon={icon} label={label}>
          {children}
        </AccordionLine>
      )}
    </div>
  );
}
