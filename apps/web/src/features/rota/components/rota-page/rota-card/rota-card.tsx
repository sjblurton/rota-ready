import type { ReactNode } from 'react';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';

export function RotaCard({ children }: { children: ReactNode }) {
  return (
    <Card look="bare-on-phone">
      <CardContent layout="rota">{children}</CardContent>
    </Card>
  );
}
