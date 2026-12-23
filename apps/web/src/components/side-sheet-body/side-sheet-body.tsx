import type { ReactNode } from 'react';

export function SideSheetBody({ children }: { children: ReactNode }) {
  return <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-4 pb-4">{children}</div>;
}
