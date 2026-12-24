import type { ComponentProps } from 'react';
import { ItemDescription as ShadcnItemDescription } from '@/shadcn/components/ui/item';

type ItemDescriptionLook = 'clamped' | 'stacked' | 'full' | 'note' | 'own-line' | 'times' | 'former-times';

const looks: Record<ItemDescriptionLook, string> = {
  clamped: '',
  stacked: 'flex flex-col',
  full: 'line-clamp-none',
  note: 'line-clamp-none break-words',
  'own-line': 'line-clamp-none basis-full',
  times: 'line-clamp-none tabular-nums',
  'former-times': 'line-clamp-none text-right tabular-nums',
};

interface ItemDescriptionProps extends Omit<ComponentProps<typeof ShadcnItemDescription>, 'className'> {
  look?: ItemDescriptionLook;
}

export function ItemDescription({ look = 'clamped', ...props }: ItemDescriptionProps) {
  return <ShadcnItemDescription className={looks[look]} {...props} />;
}
