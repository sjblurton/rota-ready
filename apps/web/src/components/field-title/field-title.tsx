import type { ComponentProps } from 'react';
import { FieldTitle as ShadcnFieldTitle } from '@/shadcn/components/ui/field';

type FieldTitleProps = Omit<ComponentProps<typeof ShadcnFieldTitle>, 'className'>;

export function FieldTitle(props: FieldTitleProps) {
  return <ShadcnFieldTitle {...props} />;
}
