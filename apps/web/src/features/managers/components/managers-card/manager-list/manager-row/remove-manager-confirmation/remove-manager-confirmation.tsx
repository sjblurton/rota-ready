import { type Manager } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useRemoveManager } from '@/features/managers/queries/manager-mutations/manager-mutations';

type RemoveManagerConfirmationProps = {
  venueId: string;
  manager: Manager;
  onDone: () => void;
};

export function RemoveManagerConfirmation({ venueId, manager, onDone }: RemoveManagerConfirmationProps) {
  const { t } = useTranslation();
  function sayNotRemoved(error: Error) {
    toastApiError(t, error);
  }

  const remove = useRemoveManager({ venueId, managerId: manager.id }, { onSuccess: onDone, onFailed: sayNotRemoved });

  return (
    <div className="flex flex-col gap-3 rounded-md bg-muted p-3">
      <p className="text-sm">
        <span className="font-medium">{t('managers.remove.title', { email: manager.email })}</span>{' '}
        <span className="text-muted-foreground">{t('managers.remove.hint')}</span>
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" autoFocus disabled={remove.isPending} onClick={onDone}>
          {t('managers.remove.cancel')}
        </Button>
        <Button type="button" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
          {t('managers.remove.submit')}
        </Button>
      </div>
    </div>
  );
}
