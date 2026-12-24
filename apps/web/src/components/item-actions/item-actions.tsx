import type { ComponentProps } from 'react';
import { ItemActions as ShadcnItemActions } from '@/shadcn/components/ui/item';

type ItemActionsDirection = 'row' | 'column';

const directions: Record<ItemActionsDirection, string> = {
  row: '',
  column: 'flex-col',
};

interface ItemActionsProps extends Omit<ComponentProps<typeof ShadcnItemActions>, 'className'> {
  direction?: ItemActionsDirection;
}

export function ItemActions({ direction = 'row', ...props }: ItemActionsProps) {
  return <ShadcnItemActions className={directions[direction]} {...props} />;
}
