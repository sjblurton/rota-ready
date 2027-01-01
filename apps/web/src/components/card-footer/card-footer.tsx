import type { ComponentProps } from 'react';
import { CardFooter as ShadcnCardFooter } from '@/shadcn/components/ui/card';

type CardFooterLayout = 'plain' | 'centred' | 'prompt' | 'wrapping-prompt' | 'note';

const layouts: Record<CardFooterLayout, string> = {
  plain: '',
  centred: 'justify-center',
  prompt: 'justify-center gap-1 text-sm text-muted-foreground',
  'wrapping-prompt': 'flex-wrap justify-center gap-x-1 text-sm text-muted-foreground',
  note: 'items-start gap-2 text-sm text-muted-foreground',
};

interface CardFooterProps extends Omit<ComponentProps<typeof ShadcnCardFooter>, 'className'> {
  layout?: CardFooterLayout;
}

export function CardFooter({ layout = 'plain', ...props }: CardFooterProps) {
  return <ShadcnCardFooter className={layouts[layout]} {...props} />;
}
