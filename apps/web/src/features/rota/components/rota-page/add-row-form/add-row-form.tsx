import { useIsManagerOf } from '@/features/venues/hooks/use-is-manager-of/use-is-manager-of';
import { useId, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { FieldDescription } from '@/components/field-description/field-description';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { Button } from '@/shadcn/components/ui/button';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { AddRowFields } from './add-row-fields/add-row-fields';
import { NewStaffMemberRowDialog } from './new-staff-member-row-dialog/new-staff-member-row-dialog';
import { useAddRowForm } from './use-add-row-form';

interface AddRowFormProps {
  rotaRef: RotaRef;
  onAdded?: (() => void) | undefined;
}

export function AddRowForm({ rotaRef, onAdded }: AddRowFormProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const formId = useId();
  const rowForm = useAddRowForm(rotaRef, onAdded);
  const { form, onSubmit, isPending, onlyRole, notOnRota, chosenFromElsewhere, asksForRole } = rowForm;
  const canChoose = onlyRole && notOnRota.length > 0;
  const holdsOpenWhileAddingRef = useUnsavedChangesRef({ hasChanges: false, isSaving: isPending });
  const submit: ComponentProps<'form'>['onSubmit'] = (event) => void form.handleSubmit(onSubmit)(event);
  const isManager = useIsManagerOf(rotaRef.venueId);
  const newStaffMember = !isManager && <NewStaffMemberRowDialog rotaRef={rotaRef} onAdded={onAdded} />;
  const addedRole = onlyRole && chosenFromElsewhere && (
    <FieldDescription>
      {asksForRole
        ? t('rota.addRow.addsChosenRole', { name: chosenFromElsewhere.name })
        : t('rota.addRow.addsRole', { name: chosenFromElsewhere.name, role: onlyRole.name })}
    </FieldDescription>
  );

  if (isPhone) {
    const showsForm = canChoose || isPending;
    return (
      <>
        <DialogBody>
          {showsForm && (
            <form
              ref={holdsOpenWhileAddingRef}
              id={formId}
              noValidate
              className="flex flex-col gap-3"
              onSubmit={submit}
            >
              <AddRowFields rowForm={rowForm} />
              {addedRole}
            </form>
          )}
          <fieldset disabled={isPending} className="contents">
            {newStaffMember}
          </fieldset>
        </DialogBody>
        {showsForm && (
          <DialogFooter>
            <Button type="submit" form={formId} disabled={isPending}>
              {t('rota.phone.addToRota')}
            </Button>
          </DialogFooter>
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {canChoose && (
        <form noValidate className="flex flex-col gap-3" onSubmit={submit}>
          <div className="flex flex-wrap items-end gap-2">
            <AddRowFields rowForm={rowForm} />
            <Button type="submit" variant="outline" disabled={isPending}>
              {t('rota.addRow.submit')}
            </Button>
          </div>
          {addedRole}
        </form>
      )}
      {newStaffMember}
    </div>
  );
}
