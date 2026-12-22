const phoneContent = [
  'inset-0 flex h-dvh max-w-none! translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 ring-0',
  '**:data-[slot$=dialog-footer]:sticky **:data-[slot$=dialog-footer]:bottom-0 **:data-[slot$=dialog-footer]:mt-auto **:data-[slot$=dialog-footer]:mb-0',
  '**:data-[slot$=dialog-footer]:flex-row **:data-[slot$=dialog-footer]:flex-wrap **:data-[slot$=dialog-footer]:rounded-none **:data-[slot$=dialog-footer]:bg-muted',
  '**:data-[slot$=dialog-footer]:pb-[max(1rem,env(safe-area-inset-bottom))]',
  '[&_[data-slot$=dialog-footer]_button]:min-h-11 [&_[data-slot$=dialog-footer]_button]:min-w-[45%] [&_[data-slot$=dialog-footer]_button]:flex-1',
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
      header: 'border-b py-3 pr-14 pl-4',
      body: phoneBody,
      status: 'shrink-0 empty:hidden px-4 pb-2',
    };
  }
  return {
    content: 'max-h-[calc(100dvh-2rem)] overflow-y-auto',
    header: '',
    body: 'contents',
    status: 'hidden',
  };
}
