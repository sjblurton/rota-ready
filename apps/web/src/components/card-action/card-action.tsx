import type { ComponentProps } from 'react';
import { CardAction as ShadcnCardAction } from '@/shadcn/components/ui/card';

type CardActionLook = 'plain' | 'muted';

const looks: Record<CardActionLook, string> = {
  plain: '',
  muted: 'text-sm text-muted-foreground',
};

interface CardActionProps extends Omit<ComponentProps<typeof ShadcnCardAction>, 'className'> {
  look?: CardActionLook;
}

export function CardAction({ look = 'plain', ...props }: CardActionProps) {
  return <ShadcnCardAction className={looks[look]} {...props} />;
}
