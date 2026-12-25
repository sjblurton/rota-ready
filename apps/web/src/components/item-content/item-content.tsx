import type { ComponentProps } from 'react';
import { ItemContent as ShadcnItemContent } from '@/shadcn/components/ui/item';

type ItemContentLayout = 'column' | 'shrinking' | 'own-line-on-phone' | 'wrapping-line' | 'full-width' | 'entry';

const layouts: Record<ItemContentLayout, string> = {
  column: '',
  shrinking: 'min-w-0',
  'own-line-on-phone': 'min-w-0 basis-full sm:basis-0',
  'wrapping-line': 'min-w-0 flex-row flex-wrap items-baseline gap-x-2',
  'full-width': 'basis-full',
  entry: 'min-w-0 gap-0.5',
};

interface ItemContentProps extends Omit<ComponentProps<typeof ShadcnItemContent>, 'className'> {
  layout?: ItemContentLayout;
}

export function ItemContent({ layout = 'column', ...props }: ItemContentProps) {
  return <ShadcnItemContent className={layouts[layout]} {...props} />;
}
