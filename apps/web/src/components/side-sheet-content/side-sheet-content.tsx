import { use, type ComponentProps, type ReactNode } from 'react';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { WasReplacedContext } from '@/lib/one-side-sheet/one-side-sheet';

const sheetBox = [
  'top-0 right-0 left-auto flex h-dvh max-h-dvh w-[32rem] max-w-none translate-x-0 translate-y-0 flex-col overflow-hidden rounded-none p-6 shadow-2xl sm:max-w-none',
  'data-open:animate-none data-closed:animate-none',
  '**:data-[slot=dialog-header]:pr-10',
  '**:data-[slot=dialog-body]:-mx-6 **:data-[slot=dialog-body]:-mb-6 **:data-[slot=dialog-body]:min-h-0 **:data-[slot=dialog-body]:flex-1 **:data-[slot=dialog-body]:overflow-y-auto **:data-[slot=dialog-body]:px-6 **:data-[slot=dialog-body]:pb-6',
].join(' ');

interface SideSheetContentProps {
  onCloseAutoFocus?: ComponentProps<typeof DialogContent>['onCloseAutoFocus'];
  children: ReactNode;
}

export function SideSheetContent({ onCloseAutoFocus, children }: SideSheetContentProps) {
  const wasReplaced = use(WasReplacedContext);

  function returnFocus(event: Event) {
    if (wasReplaced()) {
      event.preventDefault();
      return;
    }
    onCloseAutoFocus?.(event);
  }

  return (
    <DialogContent
      className={sheetBox}
      onInteractOutside={(event) => event.preventDefault()}
      onCloseAutoFocus={returnFocus}
    >
      {children}
    </DialogContent>
  );
}
