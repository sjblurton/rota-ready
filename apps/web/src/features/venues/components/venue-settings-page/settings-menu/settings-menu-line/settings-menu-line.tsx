import { ChevronRightIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/shadcn/components/ui/item';

const flatCard =
  'contents max-lg:[&>*:has([data-slot=dialog-footer])]:flex-1 **:data-[slot=card]:shrink-0 **:data-[slot=card]:rounded-none **:data-[slot=card]:bg-transparent **:data-[slot=card]:ring-0 **:data-[slot=card]:[--card-spacing:0px] **:data-[slot=card]:gap-4';

type SettingsMenuLineProps = {
  heading: string;
  summary: string;
  children: (close: () => void) => ReactNode;
};

export function SettingsMenuLine({ heading, summary, children }: SettingsMenuLineProps) {
  const [open, setOpen] = useState(false);

  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <FormDialog
        open={open}
        fullScreenUntil="lg"
        onOpenChange={setOpen}
        trigger={
          <Button
            variant="ghost"
            className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{heading}</span>
              <span className="truncate text-sm text-muted-foreground">{summary}</span>
            </span>
            <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Button>
        }
        title={heading}
        description={summary}
      >
        <div className={flatCard}>{children(() => setOpen(false))}</div>
      </FormDialog>
    </Item>
  );
}
