import type { ComponentProps } from 'react';
import { FieldSet as ShadcnFieldSet } from '@/shadcn/components/ui/field';

type FieldSetGap = 'normal' | 'small' | 'smaller' | 'tight';
type FieldSetFrame = 'none' | 'box' | 'card';

const gaps: Record<FieldSetGap, string> = {
  normal: '',
  small: 'gap-3',
  smaller: 'gap-2',
  tight: 'gap-1',
};

const frames: Record<FieldSetFrame, string> = {
  none: '',
  box: 'rounded-md border p-3',
  card: 'rounded-xl border p-3',
};

interface FieldSetProps extends Omit<ComponentProps<typeof ShadcnFieldSet>, 'className'> {
  gap?: FieldSetGap;
  frame?: FieldSetFrame;
}

export function FieldSet({ gap = 'normal', frame = 'none', ...props }: FieldSetProps) {
  return <ShadcnFieldSet className={`${gaps[gap]} ${frames[frame]}`} {...props} />;
}
