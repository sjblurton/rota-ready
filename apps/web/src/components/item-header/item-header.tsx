import type { ComponentProps } from 'react';
import { ItemHeader as ShadcnItemHeader } from '@/shadcn/components/ui/item';

interface ItemHeaderProps extends Omit<ComponentProps<typeof ShadcnItemHeader>, 'className'> {
  isStruckThrough?: boolean;
}

export function ItemHeader({ isStruckThrough = false, ...props }: ItemHeaderProps) {
  return (
    <ShadcnItemHeader
      className={isStruckThrough ? 'items-baseline gap-4 text-muted-foreground line-through' : 'items-baseline gap-4'}
      {...props}
    />
  );
}
