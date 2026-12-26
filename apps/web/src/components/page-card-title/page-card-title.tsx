import type { ReactNode } from 'react';
import { CardTitle } from '@/shadcn/components/ui/card';

export function PageCardTitle({ children }: { children: ReactNode }) {
  return (
    <CardTitle className="text-xl max-lg:font-semibold">
      <h1>{children}</h1>
    </CardTitle>
  );
}
