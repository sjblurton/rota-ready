import type { ComponentProps } from 'react';
import { ItemTitle as ShadcnItemTitle } from '@/shadcn/components/ui/item';

type ItemTitleLook = 'small' | 'name' | 'line';

const looks: Record<ItemTitleLook, string> = {
  small: '',
  name: 'text-base font-semibold',
  line: 'line-clamp-none block text-base font-normal tabular-nums',
};

interface ItemTitleProps extends Omit<ComponentProps<typeof ShadcnItemTitle>, 'className'> {
  look?: ItemTitleLook;
  showsAll?: boolean;
}

export function ItemTitle({ look = 'small', showsAll = false, ...props }: ItemTitleProps) {
  return <ShadcnItemTitle className={showsAll ? `${looks[look]} line-clamp-none` : looks[look]} {...props} />;
}
