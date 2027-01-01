import type { ReactNode } from 'react';
import { useFitsOnOneLine } from './use-fits-on-one-line/use-fits-on-one-line';
import { OpeningWarnings } from './opening-warnings/opening-warnings';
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
  return (
    <div className="relative">
      {only && <WarningRuler ref={measure} words={only.words} />}
      {only && fits ? (
        <div className="flex h-11.5 items-center gap-2 rounded-sm border border-warning-border bg-warning px-3 text-sm text-warning-foreground">
          <WarningIcon />
          {only.line}
        </div>
      ) : (
        <OpeningWarnings opens={opens} label={label}>
          {children}
        </OpeningWarnings>
      )}
    </div>
  );
}
