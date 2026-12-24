import type { ComponentProps } from 'react';
import { FieldDescription as ShadcnFieldDescription } from '@/shadcn/components/ui/field';

type FieldDescriptionProps = Omit<ComponentProps<typeof ShadcnFieldDescription>, 'className'>;

export function FieldDescription(props: FieldDescriptionProps) {
  return <ShadcnFieldDescription {...props} />;
}
