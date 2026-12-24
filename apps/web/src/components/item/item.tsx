import type { ComponentProps } from 'react';
import { Item as ShadcnItem } from '@/shadcn/components/ui/item';

type ItemLayout =
  'wrapping' | 'tap-row' | 'flush' | 'one-line' | 'one-line-on-computer' | 'ruled' | 'page-row' | 'entry-row';

const layouts: Record<ItemLayout, string> = {
  wrapping: '',
  'tap-row': 'rounded-none border-0 p-0',
  flush: 'px-0',
  'one-line': 'flex-nowrap',
  'one-line-on-computer': 'sm:flex-nowrap',
  ruled: 'min-h-16 rounded-none border-x-0 border-t-0 border-b-border px-0 py-2',
  'page-row': 'rounded-none border-0 border-border p-0 not-last:border-b *:min-h-16 *:px-3.5 *:py-2.5 *:text-base',
  'entry-row': 'min-h-16 flex-nowrap gap-3 rounded-none border-0 border-border px-3.5 py-2.5 not-last:border-b',
};

interface ItemProps extends Omit<ComponentProps<typeof ShadcnItem>, 'className'> {
  layout?: ItemLayout;
}

export function Item({ layout = 'wrapping', ...props }: ItemProps) {
  return <ShadcnItem className={layouts[layout]} {...props} />;
}
