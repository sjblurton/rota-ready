import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import { managersQuery } from '@/features/managers/queries/manager-queries/manager-queries';
import { DialogDescription, DialogHeader, DialogTitle } from '@/shadcn/components/ui/dialog';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { ManagerPhonePage } from './manager-phone-page/manager-phone-page';
import { ManagerPhoneRow } from './manager-phone-row/manager-phone-row';

export function ManagerPhoneRows({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const { data: managers } = useSuspenseQuery(managersQuery(venueId));
  const { data: departments } = useSuspenseQuery(departmentsQuery(venueId));
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const rowIdPrefix = useId();
  const opened = managers.find((manager) => manager.id === openedId);

  function open(managerId: string) {
    setOpenedId(managerId);
    setIsOpen(true);
  }

  return (
    <>
      <DialogBody ref={list} tabIndex={-1} className="outline-none">
        {managers.length === 0 && <p className="text-sm text-muted-foreground">{t('managers.list.empty')}</p>}
        {managers.length > 0 && (
          <>
            <p className="text-sm text-muted-foreground">{t('managers.card.description')}</p>
            <ItemGroup aria-label={t('managers.card.title')} className="shrink-0 gap-0 divide-y border-y">
              {managers.map((manager) => (
                <ManagerPhoneRow key={manager.id} id={`${rowIdPrefix}-${manager.id}`} manager={manager} onOpen={open} />
              ))}
            </ItemGroup>
          </>
        )}
      </DialogBody>
      <Dialog open={isOpen && opened !== undefined} onOpenChange={setIsOpen}>
        <DialogContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const row = document.getElementById(`${rowIdPrefix}-${openedId ?? ''}`);
            (row ?? list.current)?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle className="wrap-anywhere">{opened?.email}</DialogTitle>
            <DialogDescription>{t('managers.onPhone.pageDescription')}</DialogDescription>
          </DialogHeader>
          {opened && (
            <ManagerPhonePage
              venueId={venueId}
              manager={opened}
              departments={departments}
              onRemoved={() => setIsOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
