import type { ComponentProps } from 'react';
import { Field as ShadcnField } from '@/shadcn/components/ui/field';

type FieldWidth = 'full' | 'hug' | 'both-columns' | 'narrow-on-computer' | 'pair';
type FieldRow = 'normal' | 'tap';

const widths: Record<FieldWidth, string> = {
  full: '',
  hug: 'w-auto',
  'both-columns': 'sm:col-span-2',
  'narrow-on-computer': 'sm:w-56',
  pair: 'w-auto max-w-full flex-[1_1_9.5rem]',
};

const rows: Record<FieldRow, string> = {
  normal: '',
  tap: 'min-h-12 gap-3',
};

interface FieldProps extends Omit<ComponentProps<typeof ShadcnField>, 'className'> {
  width?: FieldWidth;
  row?: FieldRow;
}

export function Field({ width = 'full', row = 'normal', ...props }: FieldProps) {
  return <ShadcnField className={`${widths[width]} ${rows[row]}`} {...props} />;
}
