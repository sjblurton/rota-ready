import type { ComponentProps } from 'react';
import { CardHeader as ShadcnCardHeader } from '@/shadcn/components/ui/card';

export function CardHeader(props: Omit<ComponentProps<typeof ShadcnCardHeader>, 'className'>) {
  return <ShadcnCardHeader {...props} />;
}
