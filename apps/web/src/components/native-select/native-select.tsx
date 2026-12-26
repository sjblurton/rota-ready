import type { ComponentProps } from 'react';
import { NativeSelect as ShadcnNativeSelect } from '@/shadcn/components/ui/native-select';

type NativeSelectLook = 'fit' | 'tall' | 'full' | 'full-tall' | 'full-fits-chosen' | 'fits-chosen' | 'time-box';

const tallBelowComputer = 'max-lg:[&_select]:h-12 max-lg:[&_select]:text-base';

const looks: Record<NativeSelectLook, string> = {
  fit: tallBelowComputer,
  tall: `[&_select]:h-11 [&_select]:text-base ${tallBelowComputer}`,
  full: `w-full ${tallBelowComputer}`,
  'full-fits-chosen': `flex w-full [&_select]:w-auto [&_select]:flex-auto [&_select]:field-sizing-content [&_select]:truncate ${tallBelowComputer}`,
  'full-tall': 'w-full [&_select]:h-12 [&_select]:text-base',
  'fits-chosen': 'min-w-0 *:field-sizing-content *:truncate',
  'time-box':
    'w-16 shrink-0 [&_svg]:hidden [&_select]:h-10 max-lg:[&_select]:h-11.5 [&_select]:border-0 [&_select]:bg-transparent [&_select]:px-2 [&_select]:pr-2 [&_select]:text-center [&_select]:text-xl [&_select]:font-semibold [&_select]:tabular-nums [&_select]:ring-0 [&_select]:focus-visible:border-0 [&_select]:focus-visible:ring-0 [&_select]:aria-invalid:ring-0 dark:[&_select]:bg-transparent',
};

interface NativeSelectProps extends Omit<ComponentProps<typeof ShadcnNativeSelect>, 'className'> {
  look?: NativeSelectLook;
}

export function NativeSelect({ look = 'fit', ...props }: NativeSelectProps) {
  return <ShadcnNativeSelect className={looks[look]} {...props} />;
}
