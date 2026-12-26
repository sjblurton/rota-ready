import type { ComponentProps } from 'react';
import { FieldLegend as ShadcnFieldLegend } from '@/shadcn/components/ui/field';

type FieldLegendLook = 'medium' | 'strong' | 'heading' | 'hidden';

const looks: Record<FieldLegendLook, string> = {
  medium: '',
  strong: 'font-semibold data-[variant=label]:text-base',
  heading: 'max-lg:font-semibold max-lg:data-[variant=label]:text-base',
  hidden: 'sr-only',
};

interface FieldLegendProps extends Omit<ComponentProps<typeof ShadcnFieldLegend>, 'className'> {
  look?: FieldLegendLook;
}

export function FieldLegend({ look = 'medium', ...props }: FieldLegendProps) {
  return <ShadcnFieldLegend className={looks[look]} {...props} />;
}
