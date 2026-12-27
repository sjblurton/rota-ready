import { renameRoleSchema, type StaffMember } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId, type SubmitEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { DialogDescription } from '@/components/dialog-description/dialog-description';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogHeader } from '@/components/dialog-header/dialog-header';
import { DialogTitle } from '@/components/dialog-title/dialog-title';
import { Dialog } from '@/components/dialog/dialog';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogContent } from '@/components/dialog-content/dialog-content';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/components/input/input';
import { departmentsQuery } from '@/features/departments/queries/department-queries/department-queries';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { useAddNewShiftRole } from './use-add-new-shift-role';

interface NewShiftRoleDialogProps {
  rotaRef: RotaRef;
  staffMember: Pick<StaffMember, 'id' | 'name'>;
  onAdded: (roleId: string) => void;
  onCancel: () => void;
}

export function NewShiftRoleDialog({ rotaRef, staffMember, onAdded, onCancel }: NewShiftRoleDialogProps) {
  const { t } = useTranslation();
  const id = useId();
  const { data: departments } = useSuspenseQuery(departmentsQuery(rotaRef.venueId));
  const department = departments.find(({ id: departmentId }) => departmentId === rotaRef.departmentId);
  const form = useForm({ resolver: zodResolver(renameRoleSchema), defaultValues: { name: '' } });
  const { add, createdRole } = useAddNewShiftRole(rotaRef, staffMember.id, {
    form,
    onSuccess: (role) => onAdded(role.id),
  });
  const formRef = useUnsavedChangesRef({ hasChanges: false, isSaving: add.isPending });
  const error = form.formState.errors.name;

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.stopPropagation();
    void form.handleSubmit((request) => add.mutate(request))(event);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {department && departments.length > 1
              ? t('rota.newShiftRole.titleInDepartment', { department: department.name })
              : t('rota.newShiftRole.title')}
          </DialogTitle>
          <DialogDescription>{t('rota.newShiftRole.description', { name: staffMember.name })}</DialogDescription>
        </DialogHeader>
        <form ref={formRef} noValidate className="flex flex-col gap-6" onSubmit={onSubmit}>
          <DialogBody>
            <Field data-invalid={!!error}>
              <FieldLabel htmlFor={id}>{t('rota.newShiftRole.name')}</FieldLabel>
              <Input
                id={id}
                aria-invalid={!!error}
                aria-describedby={`${id}-error`}
                readOnly={!!createdRole}
                {...form.register('name')}
              />
              <FieldError id={`${id}-error`} errors={[error]} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <DialogCancel onClick={onCancel}>{t('rota.newShiftRole.cancel')}</DialogCancel>
            <Button type="submit" disabled={add.isPending}>
              {t('rota.newShiftRole.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
