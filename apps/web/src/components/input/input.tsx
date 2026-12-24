import type { ComponentProps } from 'react';
import { Input as ShadcnInput } from '@/shadcn/components/ui/input';

type InputLook = 'full' | 'tall' | 'short-on-computer' | 'short';

const looks: Record<InputLook, string> = {
  full: '',
  tall: 'h-12',
  'short-on-computer': 'sm:w-32',
  short: 'w-24',
};

interface InputProps extends Omit<ComponentProps<typeof ShadcnInput>, 'className'> {
  look?: InputLook;
}

export function Input({ look = 'full', ...props }: InputProps) {
  return <ShadcnInput className={`max-lg:h-12 ${looks[look]}`} {...props} />;
}
