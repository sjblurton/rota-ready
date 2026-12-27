import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogFooter as ShadcnDialogFooter } from '@/shadcn/components/ui/dialog';

type DialogFooterLayout = 'row' | 'columns' | 'first-on-own-row';

const layouts: Record<DialogFooterLayout, string> = {
  row: '',
  columns: 'grid grid-cols-2',
  'first-on-own-row': '',
};

type DialogSpace = 'normal' | 'roomy';

const phoneSpaces: Record<DialogSpace, string> = {
  normal: 'pt-3 pr-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-4',
  roomy: 'pt-4 pr-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-6',
};

const phoneLayout = [
  'mx-0 mt-auto mb-0 flex-row flex-wrap gap-2.5 rounded-none border-t bg-background',
  '[&>button]:min-h-[min(--spacing(12.5),16vw)] [&>button]:flex-1 [&>button]:text-base [&>button]:font-semibold [&>button:last-child]:flex-[2]',
].join(' ');

const phoneLayouts: Partial<Record<DialogFooterLayout, string>> = {
  'first-on-own-row': '[&>button:first-child]:basis-full',
};

interface DialogFooterProps extends Omit<ComponentProps<typeof ShadcnDialogFooter>, 'className'> {
  layout?: DialogFooterLayout;
  space?: DialogSpace;
}

export function DialogFooter({ layout = 'row', space = 'normal', ...props }: DialogFooterProps) {
  const isPhone = usePhoneLayout();
  const phone = isPhone ? `${phoneLayout} ${phoneSpaces[space]} ${phoneLayouts[layout] ?? ''}` : '';
  return <ShadcnDialogFooter data-dialog-footer className={`${layouts[layout]} ${phone}`} {...props} />;
}
