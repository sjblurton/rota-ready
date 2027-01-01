import type { ComponentProps } from 'react';

type DialogFooterLineProps = Omit<ComponentProps<'div'>, 'className'>;

export function DialogFooterLine(props: DialogFooterLineProps) {
  return <div data-dialog-footer-line className="h-11.5 w-0 min-w-full shrink-0" {...props} />;
}
