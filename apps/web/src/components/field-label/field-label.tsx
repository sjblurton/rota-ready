import type { ComponentProps } from 'react';
import { FieldLabel as ShadcnFieldLabel } from '@/shadcn/components/ui/field';

type FieldLabelLook = 'medium' | 'plain' | 'large' | 'hidden';

const looks: Record<FieldLabelLook, string> = {
  medium: '',
  plain: 'font-normal',
  large: 'text-base font-normal',
  hidden: 'sr-only',
};

interface FieldLabelProps extends Omit<ComponentProps<typeof ShadcnFieldLabel>, 'className'> {
  look?: FieldLabelLook;
}

export function FieldLabel({ look = 'medium', ...props }: FieldLabelProps) {
  return <ShadcnFieldLabel className={looks[look]} {...props} />;
}
