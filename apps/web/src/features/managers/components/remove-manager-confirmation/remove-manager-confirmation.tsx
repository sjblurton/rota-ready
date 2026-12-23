import { type Manager } from '@rota-ready/shared';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { useRemoveManager } from '@/features/managers/queries/manager-mutations/manager-mutations';

type RemoveManagerConfirmationProps = {
  venueId: string;
  manager: Manager;
  layout: 'inline' | 'footer';
  onCancel: () => void;
  onRemoved: () => void;
};

export function RemoveManagerConfirmation({ venueId, manager, layout, ...props }: RemoveManagerConfirmationProps) {
  const { t } = useTranslation();
  const remove = useRemoveManager({ venueId, managerId: manager.id }, { onSuccess: props.onRemoved });

  const question = (
    <p className="basis-full text-sm break-words">
      <span className="font-medium">{t('managers.remove.title', { email: manager.email })}</span>{' '}
      <span className="text-muted-foreground">{t('managers.remove.hint')}</span>
    </p>
  );
  const cancel = (
    <Button
      type="button"
      variant="outline"
      autoFocus
      className={layout === 'footer' ? 'basis-full!' : ''}
      disabled={remove.isPending}
      onClick={props.onCancel}
    >
      {t('managers.remove.cancel')}
    </Button>
  );
  const submit = (
    <Button
      type="button"
      variant="destructive"
      className={layout === 'footer' ? 'basis-full!' : ''}
      disabled={remove.isPending}
      onClick={() => remove.mutate()}
    >
      {t('managers.remove.submit')}
    </Button>
  );

  if (layout === 'footer') {
    return (
      <>
        {question}
        {submit}
        {cancel}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-md bg-muted p-3">
      {question}
      <div className="flex justify-end gap-2">
        {cancel}
        {submit}
      </div>
    </div>
  );
}
