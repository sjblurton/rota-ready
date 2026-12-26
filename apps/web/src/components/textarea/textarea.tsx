import type { ComponentProps } from 'react';
import { Textarea as ShadcnTextarea } from '@/shadcn/components/ui/textarea';

type TextareaLook = 'normal' | 'shift-notes';

const looks: Record<TextareaLook, string> = {
  normal: '',
  'shift-notes': 'max-lg:min-h-23',
};

interface TextareaProps extends Omit<ComponentProps<typeof ShadcnTextarea>, 'className'> {
  look?: TextareaLook;
}

export function Textarea({ look = 'normal', ...props }: TextareaProps) {
  return <ShadcnTextarea className={looks[look]} {...props} />;
}
