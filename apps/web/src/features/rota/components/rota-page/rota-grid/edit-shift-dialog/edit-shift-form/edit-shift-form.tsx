import type { Shift } from '@rota-ready/shared';
import type { ReactNode } from 'react';
import { FormProvider } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { DialogCancel } from '@/components/dialog-cancel/dialog-cancel';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { DialogFooterLine } from '@/components/dialog-footer-line/dialog-footer-line';
import { DialogBody } from '@/components/dialog-body/dialog-body';
import { Button } from '@/shadcn/components/ui/button';
import { DialogClose } from '@/shadcn/components/ui/dialog';
import { FieldGroup } from '@/shadcn/components/ui/field';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import {
  DeleteShiftDialog,
  type ShiftSummary,
} from '@/features/rota/components/rota-page/rota-grid/edit-shift-dialog/delete-shift-dialog/delete-shift-dialog';
import { KeepsItsHeight } from '@/features/rota/components/rota-page/rota-grid/keeps-its-height/keeps-its-height';
import { ShiftFields } from '@/features/rota/components/rota-page/rota-grid/shift-fields/shift-fields';
import { ShiftFormNotices } from '@/features/rota/components/rota-page/rota-grid/shift-form-notices/shift-form-notices';
import { ShiftRefusal } from '@/features/rota/components/rota-page/rota-grid/shift-refusal/shift-refusal';
import { DeletedShiftNote } from './deleted-shift-note/deleted-shift-note';
import { ShiftPersonAndDayFields } from './shift-person-and-day-fields/shift-person-and-day-fields';
import { useEditShiftForm } from './use-edit-shift-form';

interface EditShiftFormProps {
  rotaRef: RotaRef;
  shift: Shift;
  summary: ShiftSummary;
  isOpen: () => boolean;
  onDone: () => void;
  onAddAnother: ((saved: Shift) => void) | undefined;
  children: ReactNode;
  warnings: ReactNode;
}

export function EditShiftForm({
  rotaRef,
  shift,
  summary,
  isOpen,
  onDone,
  onAddAnother,
  children,
  warnings,
}: EditShiftFormProps) {
  const { t } = useTranslation();
  const edit = useEditShiftForm({ rotaRef, shift, isOpen, onDone, onAddAnother });
  const { form, seen, closeOfShiftDepartment, attachForm, isStillShown, isSaving, isDeleted } = edit;

  return (
    <FormProvider {...form}>
      <form
        ref={attachForm}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit(edit.onSubmit)(event)}
      >
        <DialogBody>
          <KeepsItsHeight>
            {children}
            <FieldGroup>
              <ShiftPersonAndDayFields rotaRef={rotaRef} />
              <ShiftFields
                rotaRef={rotaRef}
                closeOfShiftDepartment={closeOfShiftDepartment}
                currentRole={{ id: shift.roleId, name: shift.role }}
                ignoredShiftId={shift.id}
                notices={
                  <ShiftFormNotices
                    rotaRef={rotaRef}
                    closeOfShiftDepartment={closeOfShiftDepartment}
                    ignoredShiftId={shift.id}
                  />
                }
              />
              {form.formState.errors.root && <ShiftRefusal error={form.formState.errors.root} />}
            </FieldGroup>
          </KeepsItsHeight>
        </DialogBody>
        <DialogFooter pinned layout={onAddAnother ? 'first-on-own-row' : 'row'}>
          <DialogFooterLine>{isDeleted ? <DeletedShiftNote /> : warnings}</DialogFooterLine>
          {onAddAnother && (
            <Button type="button" variant="outline" disabled={isSaving || isDeleted} onClick={edit.addAnother}>
              {t('rota.editShift.addAnother')}
            </Button>
          )}
          <DeleteShiftDialog
            rotaRef={rotaRef}
            shift={seen}
            summary={summary}
            isOpen={isStillShown}
            isDisabled={isSaving || isDeleted}
            onDone={onDone}
            keepTyping={edit.keepTyping}
          />
          <DialogClose asChild>
            <DialogCancel>{t('rota.editShift.cancel')}</DialogCancel>
          </DialogClose>
          <Button type="submit" disabled={isSaving || isDeleted}>
            {t('rota.editShift.submit')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}
