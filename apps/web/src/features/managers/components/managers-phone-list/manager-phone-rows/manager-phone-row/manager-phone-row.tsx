import type { Manager } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import type { Ref } from 'react';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/shadcn/components/ui/item';

type ManagerPhoneRowProps = { ref: Ref<HTMLButtonElement>; manager: Manager; onOpen: (managerId: string) => void };

export function ManagerPhoneRow({ ref, manager, onOpen }: ManagerPhoneRowProps) {
  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <Button
        variant="ghost"
        className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
        ref={ref}
        onClick={() => onOpen(manager.id)}
      >
        <span className="min-w-0 font-medium wrap-anywhere">{manager.email}</span>
        <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </Button>
    </Item>
  );
}
