import { staffMemberDetailsSchema, type StaffMember, type StaffMemberDetails } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { NewStaffMemberFields } from './new-staff-member-fields/new-staff-member-fields';
import { useAddStaffMember } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { Button } from '@/shadcn/components/ui/button';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { FieldGroup } from '@/shadcn/components/ui/field';

const emptyStaffMember = { name: '', roleId: '', email: '', phone: '' };

interface AddStaffMemberFormProps {
  venueId: string;
  departmentId?: string;
  onAdded?: (added: StaffMember) => void;
  inDialog?: boolean;
}

export function AddStaffMemberForm({ venueId, departmentId, onAdded, inDialog = false }: AddStaffMemberFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: zodResolver(staffMemberDetailsSchema),
    defaultValues: emptyStaffMember,
  });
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

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
        <FieldGroup>
          <NewStaffMemberFields venueId={venueId} {...(departmentId && { departmentId })} />
        </FieldGroup>
        {inDialog ? (
          <DialogFooter className="lg:contents">
            <Button type="submit" className="sm:self-start" disabled={add.isPending}>
              {t('staff.add.submit')}
            </Button>
          </DialogFooter>
        ) : (
          <Button type="submit" className="self-start" disabled={add.isPending}>
            {t('staff.add.submit')}
          </Button>
        )}
      </form>
    </FormProvider>
  );
}
