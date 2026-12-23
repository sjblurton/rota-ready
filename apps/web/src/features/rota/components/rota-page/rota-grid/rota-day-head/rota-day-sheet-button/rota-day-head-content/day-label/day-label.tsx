import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

type DayLabelProps = { icon: LucideIcon; children: ReactNode };

export function DayLabel({ icon: Icon, children }: DayLabelProps) {
  return (
    <span className="flex items-center gap-1 text-xs font-semibold">
      <Icon aria-hidden="true" className="size-3.5" />
      {children}
    </span>
  );
}
