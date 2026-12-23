import type { Manager } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/shadcn/components/ui/item';

type ManagerPhoneRowProps = { id: string; manager: Manager; onOpen: (managerId: string) => void };

export function ManagerPhoneRow({ id, manager, onOpen }: ManagerPhoneRowProps) {
  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <Button
        variant="ghost"
        className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
        id={id}
        onClick={() => onOpen(manager.id)}
      >
        <span className="min-w-0 font-medium wrap-anywhere">{manager.email}</span>
        <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </Button>
    </Item>
  );
}
