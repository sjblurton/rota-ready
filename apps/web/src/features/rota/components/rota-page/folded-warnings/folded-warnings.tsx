import type { ReactNode } from 'react';
import { AccordionLine } from '@/features/rota/components/accordion-line/accordion-line';
import { useFitsOnOneLine } from './use-fits-on-one-line/use-fits-on-one-line';
import { useOpenWhileFocused } from './use-open-while-focused/use-open-while-focused';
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
  const { isOpen, setIsOpen, closeWhenFocusLeaves } = useOpenWhileFocused();
  return (
    <div className="relative outline-none" {...(opens === 'above' && { tabIndex: -1, onBlur: closeWhenFocusLeaves })}>
      {only && <WarningRuler ref={measure} words={only.words} />}
      {only && fits ? (
        <div className="flex h-11.5 items-center gap-2 rounded-sm border border-warning-border bg-warning px-3 text-sm text-warning-foreground">
          <WarningIcon />
          {only.line}
        </div>
      ) : (
        <AccordionLine
          tone={opens === 'above' ? 'warningBoxUnderList' : 'warningBox'}
          icon={<WarningIcon />}
          label={label}
          isOpen={isOpen}
          onOpenChange={setIsOpen}
        >
          {children}
        </AccordionLine>
      )}
    </div>
  );
}
