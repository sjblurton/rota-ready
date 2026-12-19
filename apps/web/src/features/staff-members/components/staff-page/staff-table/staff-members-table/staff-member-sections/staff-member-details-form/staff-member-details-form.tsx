import { staffMemberContactSchema, type StaffMember, type StaffMemberContact } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import { FieldGroup } from '@/shadcn/components/ui/field';
import { StaffMemberContactFields } from '@/features/staff-members/components/staff-member-contact-fields/staff-member-contact-fields';
import { useEditStaffMemberContact } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';

interface StaffMemberDetailsFormProps {
  venueId: string;
  staffMember: StaffMember;
  onDone: () => void;
}

export function StaffMemberDetailsForm({ venueId, staffMember, onDone }: StaffMemberDetailsFormProps) {
  const { t } = useTranslation();
  const form = useForm({
    resolver: zodResolver(staffMemberContactSchema),
    defaultValues: {
      name: staffMember.name,
      email: staffMember.email ?? '',
      phone: staffMember.phone ?? '',
    },
  });
  const edit = useEditStaffMemberContact({ venueId, staffMemberId: staffMember.id }, { form, onSuccess: onDone });

  useFocusOnMount(form.setFocus, 'name');

  function onSubmit(contact: StaffMemberContact) {
    edit.mutate(contact);
  }

  return (
    <FormProvider {...form}>
      <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-3">
            <StaffMemberContactFields />
          </div>
        </FieldGroup>
        <div className="flex gap-2">
          <Button type="submit" disabled={edit.isPending}>
            {t('staff.details.submit')}
          </Button>
          <Button type="button" variant="outline" onClick={onDone}>
            {t('staff.sections.cancel')}
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
