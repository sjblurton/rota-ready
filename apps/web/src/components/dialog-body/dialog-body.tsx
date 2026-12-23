import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';

type DialogBodyGap = 'normal' | 'loose';
type DialogBodyAlign = 'stretch' | 'start';

const gaps: Record<DialogBodyGap, string> = {
  normal: 'gap-4',
  loose: 'gap-6',
};

const alignments: Record<DialogBodyAlign, string> = {
  stretch: '',
  start: 'items-start',
};

const phoneLayout = [
  'min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-4 text-base [&_input]:text-base [&_textarea]:text-base',
  '[&:not(:has(~[data-dialog-footer]))]:pb-[max(1rem,env(safe-area-inset-bottom))]',
].join(' ');

interface DialogBodyProps extends Omit<ComponentProps<'div'>, 'className'> {
  gap?: DialogBodyGap;
  align?: DialogBodyAlign;
}

export function DialogBody({ gap = 'normal', align = 'stretch', ...props }: DialogBodyProps) {
  const isPhone = usePhoneLayout();
  const layout = isPhone ? phoneLayout : '';
  return (
    <div
      data-slot="dialog-body"
      className={`flex flex-col outline-none ${gaps[gap]} ${alignments[align]} ${layout}`}
      {...props}
    />
  );
}
