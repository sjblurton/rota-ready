import type { ComponentProps } from 'react';
import { Textarea as ShadcnTextarea } from '@/shadcn/components/ui/textarea';

export function Textarea(props: Omit<ComponentProps<typeof ShadcnTextarea>, 'className'>) {
  return <ShadcnTextarea {...props} />;
}
