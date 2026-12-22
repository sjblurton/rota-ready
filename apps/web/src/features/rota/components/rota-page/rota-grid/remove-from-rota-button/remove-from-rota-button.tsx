import { rotaStatus, type StaffMember } from '@rota-ready/shared';
import type { ComponentProps, MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog';
import { Button } from '@/shadcn/components/ui/button';
import { UserMinusIcon } from 'lucide-react';
import { useRemoveRow } from './remove-row-mutation/remove-row-mutation';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface RemoveFromRotaButtonProps {
  rotaRef: RotaRef;
  staffMember: StaffMember;
  layout?: 'computer' | 'phone' | 'phone-icon';
  beforeRemoving?: () => void;
}

export function RemoveFromRotaButton({
  rotaRef,
  staffMember,
  layout = 'computer',
  beforeRemoving,
}: RemoveFromRotaButtonProps) {
  const { t } = useTranslation();
  const { status, shifts } = useRotaWeek(rotaRef);
  const remove = useRemoveRow(rotaRef, staffMember.id);
  const shiftCount = shifts.filter(({ staffMemberId }) => staffMemberId === staffMember.id).length;
  const trigger = (props: ComponentProps<typeof Button>) =>
    layout === 'phone-icon' ? (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 shrink-0 self-start"
        aria-label={t('rota.removeRow.fromWeek', { name: staffMember.name })}
        {...props}
      >
        <UserMinusIcon aria-hidden="true" className="size-5" />
      </Button>
    ) : (
      <Button
        type="button"
        variant="ghost"
        size="xs"
        className={layout === 'phone' ? 'min-h-11 px-3' : '-ml-2'}
        aria-label={t('rota.removeRow.label', { name: staffMember.name })}
        {...props}
      >
        {t('rota.removeRow.button')}
      </Button>
    );

  function removeNow() {
    beforeRemoving?.();
    remove.mutate();
  }

  if (shiftCount === 0) {
    return trigger({ disabled: remove.isPending, onClick: removeNow });
  }

  function confirm(event: MouseEvent) {
    event.preventDefault();
    removeNow();
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>{trigger({})}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('rota.removeRow.title', { name: staffMember.name, count: shiftCount })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {status === rotaStatus.published
              ? t('rota.removeRow.descriptionPublished', { count: shiftCount })
              : t('rota.removeRow.description', { count: shiftCount })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('rota.removeRow.cancel')}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={remove.isPending} onClick={confirm}>
            {t('rota.removeRow.confirm')}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
