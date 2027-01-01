import type { ComponentProps, ReactNode } from 'react';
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
  '[&>button]:min-h-12.5 [&>button]:flex-1 [&>button]:text-base [&>button]:font-semibold [&>button:last-child]:flex-[2]',
].join(' ');

const phoneLayouts: Partial<Record<DialogFooterLayout, string>> = {
  'first-on-own-row': '[&>button:first-of-type]:basis-full',
};

const pinnedToTheBottom =
  'sticky -bottom-4 bg-[color-mix(in_oklab,var(--muted)_50%,var(--popover))] [&_*]:-scroll-mb-36';

interface DialogFooterProps extends Omit<ComponentProps<typeof ShadcnDialogFooter>, 'className'> {
  layout?: DialogFooterLayout;
  space?: DialogSpace;
  pinned?: boolean;
  above?: ReactNode;
}

export function DialogFooter({
  layout = 'row',
  space = 'normal',
  pinned = false,
  above,
  children,
  ...props
}: DialogFooterProps) {
  const isPhone = usePhoneLayout();
  const phone = isPhone ? `${phoneLayout} ${phoneSpaces[space]} ${phoneLayouts[layout] ?? ''}` : '';
  const pin = pinned && !isPhone ? pinnedToTheBottom : '';
  const wrap = above === undefined ? '' : 'sm:flex-wrap';
  return (
    <ShadcnDialogFooter
      data-dialog-footer
      data-pinned-footer={pin ? true : undefined}
      className={`${layouts[layout]} ${wrap} ${phone} ${pin}`}
      {...props}
    >
      {above !== undefined && <div className="h-11.5 w-0 min-w-full shrink-0">{above}</div>}
      {children}
    </ShadcnDialogFooter>
  );
}
