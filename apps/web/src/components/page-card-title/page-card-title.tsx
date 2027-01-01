import type { ReactNode } from 'react';
import { CardTitle } from '@/components/card-title/card-title';

export function PageCardTitle({ children }: { children: ReactNode }) {
  return (
    <CardTitle look="page">
      <h1>{children}</h1>
    </CardTitle>
  );
}
