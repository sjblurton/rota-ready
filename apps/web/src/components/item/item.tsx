import type { ComponentProps } from 'react';
import { Item as ShadcnItem } from '@/shadcn/components/ui/item';

type ItemLayout = 'wrapping' | 'tap-row' | 'flush' | 'one-line' | 'one-line-on-computer';

const layouts: Record<ItemLayout, string> = {
  wrapping: '',
  'tap-row': 'rounded-none border-0 p-0',
  flush: 'px-0',
  'one-line': 'flex-nowrap',
  'one-line-on-computer': 'sm:flex-nowrap',
};

interface ItemProps extends Omit<ComponentProps<typeof ShadcnItem>, 'className'> {
  layout?: ItemLayout;
}

export function Item({ layout = 'wrapping', ...props }: ItemProps) {
  return <ShadcnItem className={layouts[layout]} {...props} />;
}
