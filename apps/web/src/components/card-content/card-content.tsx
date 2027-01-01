import type { ComponentProps } from 'react';
import { CardContent as ShadcnCardContent } from '@/shadcn/components/ui/card';

type CardContentLayout = 'plain' | 'close-stack' | 'stack' | 'wide-stack' | 'muted-stack' | 'fill' | 'rota';

const layouts: Record<CardContentLayout, string> = {
  plain: '',
  'close-stack': 'flex flex-col gap-3',
  stack: 'flex flex-col gap-4',
  'wide-stack': 'flex flex-col gap-6',
  'muted-stack': 'flex flex-col gap-3 text-sm text-muted-foreground',
  fill: 'flex-1',
  rota: 'flex flex-col gap-4 max-lg:gap-2 max-lg:px-0',
};

interface CardContentProps extends Omit<ComponentProps<typeof ShadcnCardContent>, 'className'> {
  layout?: CardContentLayout;
}

export function CardContent({ layout = 'plain', ...props }: CardContentProps) {
  return <ShadcnCardContent className={layouts[layout]} {...props} />;
}
