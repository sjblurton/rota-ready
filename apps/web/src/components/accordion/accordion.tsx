import type { ComponentProps } from 'react';
import { Accordion as ShadcnAccordion } from '@/shadcn/components/ui/accordion';

type AccordionLayout = 'plain' | 'framed' | 'cards' | 'page-rows';

const layouts: Record<AccordionLayout, string> = {
  plain: '',
  framed: 'rounded-md border',
  cards: 'gap-2',
  'page-rows': '-mx-4 w-auto border-y',
};

type WithoutClassName<Props> = Props extends unknown ? Omit<Props, 'className'> : never;

type AccordionProps = WithoutClassName<ComponentProps<typeof ShadcnAccordion>> & { layout?: AccordionLayout };

export function Accordion({ layout = 'plain', ...props }: AccordionProps) {
  return <ShadcnAccordion className={layouts[layout]} {...props} />;
}
