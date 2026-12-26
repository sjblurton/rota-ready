import type { Manager } from '@rota-ready/shared';
import type { Ref } from 'react';
import { Item } from '@/components/item/item';
import { PageRowButton } from '@/components/page-row-button/page-row-button';

type ManagerPhoneRowProps = { ref: Ref<HTMLButtonElement>; manager: Manager; onOpen: (managerId: string) => void };

export function ManagerPhoneRow({ ref, manager, onOpen }: ManagerPhoneRowProps) {
  return (
    <Item role="listitem" layout="page-row">
      <PageRowButton ref={ref} heading={manager.email} onClick={() => onOpen(manager.id)} />
    </Item>
  );
}
