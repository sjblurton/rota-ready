import type { ComponentProps } from 'react';
import { ItemTitle as ShadcnItemTitle } from '@/shadcn/components/ui/item';

interface ItemTitleProps extends Omit<ComponentProps<typeof ShadcnItemTitle>, 'className'> {
  showsAll?: boolean;
}

export function ItemTitle({ showsAll = false, ...props }: ItemTitleProps) {
  return <ShadcnItemTitle className={showsAll ? 'line-clamp-none' : ''} {...props} />;
}
