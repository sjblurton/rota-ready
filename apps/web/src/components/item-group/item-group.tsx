import type { ComponentProps } from 'react';
import { ItemGroup as ShadcnItemGroup } from '@/shadcn/components/ui/item';

type ItemGroupLayout = 'spaced' | 'cards' | 'scrolling-cards' | 'lines' | 'ruled' | 'page-rows';

const layouts: Record<ItemGroupLayout, string> = {
  spaced: '',
  cards: 'gap-2',
  'scrolling-cards': 'max-h-[50vh] gap-2 overflow-y-auto',
  lines: 'shrink-0 gap-0 divide-y border-y',
  ruled: 'gap-0',
  'page-rows': '-mx-4 w-auto shrink-0 gap-0 border-y',
};

interface ItemGroupProps extends Omit<ComponentProps<typeof ShadcnItemGroup>, 'className'> {
  layout?: ItemGroupLayout;
}

export function ItemGroup({ layout = 'spaced', ...props }: ItemGroupProps) {
  return <ShadcnItemGroup className={layouts[layout]} {...props} />;
}
