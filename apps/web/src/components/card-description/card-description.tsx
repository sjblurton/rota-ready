import type { ComponentProps } from 'react';
import { CardDescription as ShadcnCardDescription } from '@/shadcn/components/ui/card';

export function CardDescription(props: Omit<ComponentProps<typeof ShadcnCardDescription>, 'className'>) {
  return <ShadcnCardDescription {...props} />;
}
