import type { ComponentProps } from 'react';
import { ItemFooter as ShadcnItemFooter } from '@/shadcn/components/ui/item';

export function ItemFooter(props: Omit<ComponentProps<typeof ShadcnItemFooter>, 'className'>) {
  return <ShadcnItemFooter className="flex-wrap" {...props} />;
}
