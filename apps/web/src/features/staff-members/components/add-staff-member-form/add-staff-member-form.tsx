import { staffMemberDetailsSchema, type StaffMember, type StaffMemberDetails } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { NewStaffMemberFields } from './new-staff-member-fields/new-staff-member-fields';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { useAddStaffMember } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { Button } from '@/shadcn/components/ui/button';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { FieldGroup } from '@/shadcn/components/ui/field';

const emptyStaffMember = { name: '', roleId: '', email: '', phone: '' };

type AddStaffMemberFormLayout = 'inline' | 'dialog' | 'phoneDialog';

interface AddStaffMemberFormProps {
  venueId: string;
  departmentId?: string;
  onAdded?: (added: StaffMember) => void;
  layout?: AddStaffMemberFormLayout;
}

export function AddStaffMemberForm({ venueId, departmentId, onAdded, layout = 'inline' }: AddStaffMemberFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: zodResolver(staffMemberDetailsSchema),
    defaultValues: emptyStaffMember,
  });
  const unsavedChangesRef = useUnsavedChangesRef(form.formState.isDirty);
  const add = useAddStaffMember(venueId, {
    form,
    onSuccess: (added) => {
      form.reset(emptyStaffMember, { keepFieldsRef: true });
      form.setFocus('name');
      onAdded?.(added);
    },
  });

  function onSubmit(details: StaffMemberDetails) {
    add.mutate(details);
  }

  const fields = (
    <FieldGroup>
      <NewStaffMemberFields venueId={venueId} {...(departmentId && { departmentId })} />
    </FieldGroup>
  );

  return (
    <FormProvider {...form}>
      <form
        ref={unsavedChangesRef}
        data-holds-layout={layout === 'inline' && form.formState.isDirty ? true : undefined}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        {layout === 'inline' ? (
          <>
            {fields}
            <Button type="submit" className="self-start" disabled={add.isPending}>
              {t('staff.add.submit')}
            </Button>
          </>
        ) : (
          <>
            <DialogBody>{fields}</DialogBody>
            <DialogFooter>
              {layout === 'dialog' && (
                <DialogClose asChild>
                  <DialogCancel>{t('staff.add.cancel')}</DialogCancel>
                </DialogClose>
              )}
              <Button type="submit" disabled={add.isPending}>
                {layout === 'phoneDialog' ? t('staff.add.submitOnPhone') : t('staff.add.submit')}
              </Button>
            </DialogFooter>
          </>
        )}
      </form>
    </FormProvider>
  );
}
