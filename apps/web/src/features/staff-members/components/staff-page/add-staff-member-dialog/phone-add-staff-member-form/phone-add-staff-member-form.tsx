import type { StaffMember } from '@rota-ready/shared';
import { Plus } from 'lucide-react';
import { useId } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { FieldLegend } from '@/components/field-legend/field-legend';
import { FieldError } from '@/components/field-error/field-error';
import { AddRoleDialog } from '@/features/staff-members/components/add-role-dialog/add-role-dialog';
import { RoleTickList } from '../../role-tick-list/role-tick-list';
import { UsualRoleField } from '../../usual-role-field/usual-role-field';
import { StaffMemberContactFields } from '@/features/staff-members/components/staff-member-contact-fields/staff-member-contact-fields';
import { Button } from '@/shadcn/components/ui/button';
import { FieldDescription, FieldGroup, FieldSet } from '@/shadcn/components/ui/field';
import { usePhoneAddStaffMemberForm } from './use-phone-add-staff-member-form';

interface PhoneAddStaffMemberFormProps {
  venueId: string;
  onAdded: (added: StaffMember) => void;
}

export function PhoneAddStaffMemberForm({ venueId, onAdded }: PhoneAddStaffMemberFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const {
    form,
    isTicked,
    tick,
    tickedRoles,
    usualRoleId,
    chooseUsualRole,
    firstTickRef,
    rolesError,
    unsavedChangesRef,
    isAdding,
    submit,
    focusTicks,
  } = usePhoneAddStaffMemberForm(venueId, { onAdded });

  return (
    <FormProvider {...form}>
      <form ref={unsavedChangesRef} noValidate className="flex flex-col gap-6" onSubmit={(event) => void submit(event)}>
        <DialogBody>
          <FieldGroup>
            <StaffMemberContactFields />
            <FieldSet className="gap-3" data-invalid={!!rolesError}>
              <FieldLegend look="heading">{t('staff.roles.heading')}</FieldLegend>
              <FieldDescription id={`${id}-roles-hint`}>{t('staff.add.rolesHint')}</FieldDescription>
              <RoleTickList
                venueId={venueId}
                isTicked={isTicked}
                onTick={tick}
                invalid={!!rolesError}
                describedBy={`${id}-roles-hint ${id}-roles-error`}
                firstTickRef={firstTickRef}
              />
              <FieldError id={`${id}-roles-error`} errors={[rolesError]} />
              <AddRoleDialog venueId={venueId} onAdded={(role) => tick(role.id, true)} onFull={focusTicks}>
                <Button type="button" variant="outline" className="h-12 text-base">
                  <Plus aria-hidden="true" />
                  {t('roles.onPhone.addButton')}
                </Button>
              </AddRoleDialog>
            </FieldSet>
            {tickedRoles.length > 1 && (
              <UsualRoleField tickedRoles={tickedRoles} usualRoleId={usualRoleId} onChoose={chooseUsualRole} />
            )}
          </FieldGroup>
        </DialogBody>
        <DialogFooter>
          <Button type="submit" disabled={isAdding}>
            {t('staff.add.submitOnPhone')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
