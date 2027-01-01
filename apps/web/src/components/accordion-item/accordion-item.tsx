import type { ComponentProps } from 'react';
import { AccordionItem as ShadcnAccordionItem } from '@/shadcn/components/ui/accordion';

type AccordionItemLook =
  | 'plain'
  | 'card'
  | 'page-row'
  | 'warning-line'
  | 'needs-cover-line'
  | 'warning-box'
  | 'warning-box-under-list'
  | 'box';

const looks: Record<AccordionItemLook, string> = {
  plain: '',
  card: 'rounded-md border px-3',
  'page-row': 'px-3.5',
  'warning-line': 'bg-warning px-4 text-warning-foreground',
  'needs-cover-line': 'bg-needs-cover px-4 text-needs-cover-foreground',
  'warning-box': 'rounded-sm border border-warning-border bg-warning px-3 text-warning-foreground',
  'warning-box-under-list': 'relative rounded-sm border border-warning-border bg-warning px-3 text-warning-foreground',
  box: 'rounded-sm border px-3',
};

interface AccordionItemProps extends Omit<ComponentProps<typeof ShadcnAccordionItem>, 'className'> {
  look?: AccordionItemLook;
}

export function AccordionItem({ look = 'plain', ...props }: AccordionItemProps) {
  return <ShadcnAccordionItem className={looks[look]} {...props} />;
}
