import type { ComponentProps } from 'react';
import { Card as ShadcnCard } from '@/shadcn/components/ui/card';

type CardLook = 'boxed' | 'today' | 'link' | 'bare-on-phone';

const looks: Record<CardLook, string> = {
  boxed: '',
  today: 'border-2 border-today-border',
  link: 'h-full transition-colors hover:bg-muted/60',
  'bare-on-phone': 'overflow-visible max-lg:rounded-none max-lg:bg-transparent max-lg:py-0 max-lg:ring-0',
};

interface CardProps extends Omit<ComponentProps<typeof ShadcnCard>, 'className'> {
  look?: CardLook;
}

export function Card({ look = 'boxed', ...props }: CardProps) {
  return <ShadcnCard className={looks[look]} {...props} />;
}
