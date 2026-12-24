import type { ReactNode } from 'react';
import { Card, CardContent } from '@/shadcn/components/ui/card';

export function RotaCard({ children }: { children: ReactNode }) {
  return (
    <Card className="overflow-visible max-lg:rounded-none max-lg:bg-transparent max-lg:py-0 max-lg:ring-0 lg:overflow-hidden">
      <CardContent className="flex flex-col gap-4 max-lg:gap-2 max-lg:px-0">{children}</CardContent>
    </Card>
  );
}
