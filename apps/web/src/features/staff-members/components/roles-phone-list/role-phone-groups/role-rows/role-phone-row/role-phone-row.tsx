import type { Role } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import type { Ref } from 'react';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/shadcn/components/ui/item';

type RolePhoneRowProps = { ref: Ref<HTMLButtonElement>; role: Role; onOpen: (role: Role) => void };

export function RolePhoneRow({ ref, role, onOpen }: RolePhoneRowProps) {
  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <Button
        variant="ghost"
        className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
        ref={ref}
        onClick={() => onOpen(role)}
      >
        <span className="font-medium wrap-anywhere">{role.name}</span>
        <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </Button>
    </Item>
  );
}
