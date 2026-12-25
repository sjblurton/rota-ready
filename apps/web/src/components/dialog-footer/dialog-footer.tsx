import type { ComponentProps } from 'react';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { DialogFooter as ShadcnDialogFooter } from '@/shadcn/components/ui/dialog';

type DialogFooterLayout = 'row' | 'columns' | 'first-on-own-row';

const layouts: Record<DialogFooterLayout, string> = {
  row: '',
  columns: 'grid grid-cols-2',
  'first-on-own-row': 'max-lg:[&>button:first-child]:basis-full',
};

const phoneLayout = [
  'mx-0 mt-auto mb-0 flex-row flex-wrap gap-2.5 rounded-none border-t bg-background',
  'pt-3 pr-4 pb-[max(1rem,env(safe-area-inset-bottom))] pl-4',
  '[&>button]:min-h-[50px] [&>button]:flex-1 [&>button]:font-semibold [&>button:last-child]:flex-[2]',
].join(' ');

interface DialogFooterProps extends Omit<ComponentProps<typeof ShadcnDialogFooter>, 'className'> {
  layout?: DialogFooterLayout;
}

export function DialogFooter({ layout = 'row', ...props }: DialogFooterProps) {
  const isPhone = usePhoneLayout();
  const phone = isPhone ? phoneLayout : '';
  return <ShadcnDialogFooter data-dialog-footer className={`${layouts[layout]} ${phone}`} {...props} />;
}
