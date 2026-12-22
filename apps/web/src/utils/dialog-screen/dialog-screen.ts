const phoneContent = [
  'inset-0 flex h-dvh w-full max-w-none! translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0',
  'data-open:animate-none data-closed:animate-none',
  '**:data-[slot$=dialog-footer]:sticky **:data-[slot$=dialog-footer]:bottom-0 **:data-[slot$=dialog-footer]:mt-auto **:data-[slot$=dialog-footer]:mb-0',
  '**:data-[slot$=dialog-footer]:flex-row **:data-[slot$=dialog-footer]:gap-2.5 **:data-[slot$=dialog-footer]:rounded-none **:data-[slot$=dialog-footer]:border-t **:data-[slot$=dialog-footer]:bg-background',
  '**:data-[slot$=dialog-footer]:pt-3 **:data-[slot$=dialog-footer]:pr-4 **:data-[slot$=dialog-footer]:pb-[max(1rem,env(safe-area-inset-bottom))] **:data-[slot$=dialog-footer]:pl-4',
  '[&_[data-slot$=dialog-footer]_button]:min-h-[50px] [&_[data-slot$=dialog-footer]_button]:flex-1 [&_[data-slot$=dialog-footer]_button]:font-semibold',
  '[&_[data-action=main]]:flex-[2] [&_[data-action=main-opener]_button]:flex-[2] [&_[data-action=main-opener]_button]:border-primary [&_[data-action=main-opener]_button]:bg-primary [&_[data-action=main-opener]_button]:text-primary-foreground',
].join(' ');

const phoneBody = [
  'flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-4',
  'has-[[data-slot$=dialog-footer]]:scroll-pb-44',
  'not-has-[[data-slot$=dialog-footer]]:pb-[max(1rem,env(safe-area-inset-bottom))]',
  '[&>*:has([data-slot$=dialog-footer])]:flex-1',
].join(' ');

export function dialogScreen(isPhone: boolean) {
  if (isPhone) {
    return {
      content: phoneContent,
      body: phoneBody,
      status: 'shrink-0 empty:hidden px-4 pb-2',
    };
  }
  return {
    content: 'max-h-[calc(100dvh-2rem)] overflow-y-auto',
    body: 'contents',
    status: 'hidden',
  };
}
