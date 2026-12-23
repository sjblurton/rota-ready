import type { Department } from '@rota-ready/shared';
import { ChevronRightIcon } from 'lucide-react';
import { Button } from '@/shadcn/components/ui/button';
import { Item } from '@/shadcn/components/ui/item';

type DepartmentPhoneRowProps = { department: Department; onOpen: (department: Department, row: HTMLElement) => void };

export function DepartmentPhoneRow({ department, onOpen }: DepartmentPhoneRowProps) {
  return (
    <Item role="listitem" className="rounded-none border-0 p-0">
      <Button
        variant="ghost"
        className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-1 py-3 text-left font-normal whitespace-normal"
        onClick={(event) => onOpen(department, event.currentTarget)}
      >
        <span className="font-medium wrap-anywhere">{department.name}</span>
        <ChevronRightIcon aria-hidden="true" className="shrink-0 text-muted-foreground" />
      </Button>
    </Item>
  );
}
