import type { ErrorGroup } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FormDialog } from '@/components/form-dialog/form-dialog';
import { ErrorGroupDetails } from './error-group-details/error-group-details';

export function ErrorGroupDialog({ group }: { group: ErrorGroup }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button variant="outline" size="sm">
          {t('operator.errors.open')}
          <span className="sr-only"> {group.message}</span>
        </Button>
      }
      title={t('operator.errors.dialog.title')}
      description={group.message}
      size="widest"
    >
      <ErrorGroupDetails groupId={group.id} />
    </FormDialog>
  );
}
