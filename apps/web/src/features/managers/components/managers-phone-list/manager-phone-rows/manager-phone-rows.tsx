import { useTranslation } from 'react-i18next';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Dialog } from '@/components/dialog/dialog';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { ItemGroup } from '@/shadcn/components/ui/item';
import { ManagerPhonePage } from './manager-phone-page/manager-phone-page';
import { ManagerPhoneRow } from './manager-phone-row/manager-phone-row';
import { useManagerPage } from './use-manager-page/use-manager-page';

export function ManagerPhoneRows({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const {
    managers,
    departments,
    opened,
    isOpen,
    setIsOpen,
    open,
    closeAfterRemoving,
    list,
    rowRef,
    focusTarget,
    returnFocus,
  } = useManagerPage(venueId);

  return (
    <>
      <DialogBody ref={list} tabIndex={-1}>
        {managers.length === 0 && <p className="text-sm text-muted-foreground">{t('managers.list.empty')}</p>}
        {managers.length > 0 && (
          <>
            <p className="text-sm text-muted-foreground">{t('managers.card.description')}</p>
            <ItemGroup aria-label={t('managers.card.title')} className="shrink-0 gap-0 divide-y border-y">
              {managers.map((manager) => (
                <ManagerPhoneRow key={manager.id} ref={rowRef(manager.id)} manager={manager} onOpen={open} />
              ))}
            </ItemGroup>
          </>
        )}
      </DialogBody>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent onCloseAutoFocus={returnFocus}>
          <DialogHeader>
            <DialogTitle>{opened?.email}</DialogTitle>
            <DialogDescription>{t('managers.onPhone.pageDescription')}</DialogDescription>
          </DialogHeader>
          {opened && (
            <ManagerPhonePage
              key={opened.id}
              venueId={venueId}
              manager={opened}
              departments={departments}
              onRemoved={() => closeAfterRemoving(opened.id)}
              focusAfterRemoving={focusTarget}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
