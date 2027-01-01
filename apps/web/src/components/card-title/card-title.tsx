import type { ComponentProps } from 'react';
import { CardTitle as ShadcnCardTitle } from '@/shadcn/components/ui/card';

type CardTitleLook = 'plain' | 'page' | 'plan' | 'day' | 'task';

const looks: Record<CardTitleLook, string> = {
  plain: '',
  page: 'text-xl max-lg:font-semibold',
  plan: 'flex flex-wrap items-center gap-3',
  day: 'flex flex-wrap items-center gap-2 text-base',
  task: 'flex items-center gap-3 text-base',
};

interface CardTitleProps extends Omit<ComponentProps<typeof ShadcnCardTitle>, 'className'> {
  look?: CardTitleLook;
}

export function CardTitle({ look = 'plain', ...props }: CardTitleProps) {
  return <ShadcnCardTitle className={looks[look]} {...props} />;
}
