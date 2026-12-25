import { ChevronRightIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { Button } from '@/shadcn/components/ui/button';
import { DialogTrigger } from '@/shadcn/components/ui/dialog';
import { Item } from '@/components/item/item';

type SettingsMenuLineProps = {
  heading: string;
  summary: string | string[];
  opensList?: boolean;
  children: (close: () => void) => ReactNode;
};

export function SettingsMenuLine({ heading, summary, opensList = false, children }: SettingsMenuLineProps) {
  const [open, setOpen] = useState(false);
  const isDescribed = !opensList && !Array.isArray(summary);

  return (
    <Item role="listitem" layout="page-row">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            variant="ghost"
            className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
          >
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="font-semibold">{heading}</span>
              {[summary].flat().map((line, index) => (
                <span key={index} className="truncate text-sm text-muted-foreground">
                  {line}
                </span>
              ))}
            </span>
            <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
          </Button>
        </DialogTrigger>
        <DialogContent {...(!isDescribed && { 'aria-describedby': undefined })}>
          <DialogHeader>
            <DialogTitle>{heading}</DialogTitle>
            {isDescribed && <DialogDescription>{summary}</DialogDescription>}
          </DialogHeader>
          {children(() => setOpen(false))}
        </DialogContent>
      </Dialog>
    </Item>
  );
}
