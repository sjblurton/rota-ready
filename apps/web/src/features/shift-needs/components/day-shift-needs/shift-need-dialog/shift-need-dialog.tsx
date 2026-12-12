import {
  newShiftNeedFieldValues,
  shiftNeedFieldsOf,
  shiftNeedFormSchema,
  type ShiftNeed,
  type ShiftNeedForm,
  type ShiftNeedRequest,
  type Weekday,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { PlusIcon } from 'lucide-react';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import type { DepartmentRef } from '@/features/opening-hours/queries/opening-hours-queries/opening-hours-queries';
import {
  ShiftNeedFields,
  useDepartmentRoles,
} from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';
import { useAddShiftNeed, useEditShiftNeed, useRemoveShiftNeed } from './shift-need-mutations/shift-need-mutations';
import { useShiftNeedText } from '@/features/shift-needs/hooks/shift-need-text/shift-need-text';

function useShiftNeedForm(weekday: Weekday, defaultValues: ShiftNeedForm) {
  return useForm<ShiftNeedForm, unknown, ShiftNeedRequest>({
    resolver: zodResolver(shiftNeedFormSchema(weekday)),
    defaultValues,
  });
}

interface AddShiftNeedDialogProps {
  department: DepartmentRef;
  weekday: Weekday;
}

export function AddShiftNeedDialog({ department, weekday }: AddShiftNeedDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const weekdayName = t(`openingHours.weekday.${weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          aria-label={t('shiftNeeds.add.label', { weekday: weekdayName })}
        >
          <PlusIcon aria-hidden="true" />
          {t('shiftNeeds.add.button')}
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('shiftNeeds.add.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('shiftNeeds.form.description')}</DialogDescription>
        </DialogHeader>
        <AddShiftNeedForm department={department} weekday={weekday} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function AddShiftNeedForm({ department, weekday, onDone }: AddShiftNeedDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const [firstRole] = useDepartmentRoles(department);
  const form = useShiftNeedForm(weekday, {
    shiftNeeds: [newShiftNeedFieldValues(firstRole?.id ?? '')],
  });
  const add = useAddShiftNeed(department, { onSuccess: onDone });

  if (!firstRole) return <NoRolesInDepartment />;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit((request) => add.mutate(request))(event)}
      >
        <ShiftNeedFields department={department} name="shiftNeeds.0" />
        <DialogFooter>
          <CancelButton />
          <Button type="submit" disabled={add.isPending}>
            {t('shiftNeeds.form.save')}
          </Button>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

interface EditShiftNeedDialogProps {
  department: DepartmentRef;
  shiftNeed: ShiftNeed;
}

export function EditShiftNeedDialog({ department, shiftNeed }: EditShiftNeedDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { roleName, times: shownTimes, headcount } = useShiftNeedText(department, shiftNeed);
  const weekdayName = t(`openingHours.weekday.${shiftNeed.weekday}`);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          aria-label={t('shiftNeeds.edit.label', { role: roleName, times: shownTimes, count: shiftNeed.headcount })}
          className="h-auto w-full min-w-0 flex-col items-stretch gap-0 px-2 py-1 text-left font-normal whitespace-normal"
        >
          <span className="font-medium break-words">{roleName}</span>
          <span className="flex flex-wrap justify-between gap-x-2 text-muted-foreground">
            <span>{shownTimes}</span>
            <span>{headcount}</span>
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('shiftNeeds.edit.title', { weekday: weekdayName })}</DialogTitle>
          <DialogDescription>{t('shiftNeeds.form.description')}</DialogDescription>
        </DialogHeader>
        <EditShiftNeedForm department={department} shiftNeed={shiftNeed} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditShiftNeedForm({ department, shiftNeed, onDone }: EditShiftNeedDialogProps & { onDone: () => void }) {
  const { t } = useTranslation();
  const form = useShiftNeedForm(shiftNeed.weekday, { shiftNeeds: [shiftNeedFieldsOf(shiftNeed)] });
  const edit = useEditShiftNeed(department, shiftNeed.id, { onSuccess: onDone });
  const remove = useRemoveShiftNeed(department, shiftNeed.id, { onSuccess: onDone });
  const saving = edit.isPending || remove.isPending;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => void form.handleSubmit((request) => edit.mutate(request))(event)}
      >
        <ShiftNeedFields department={department} name="shiftNeeds.0" />
        <DialogFooter className="sm:justify-between">
          <Button type="button" variant="destructive" disabled={saving} onClick={() => remove.mutate(undefined)}>
            {t('shiftNeeds.edit.remove')}
          </Button>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <CancelButton />
            <Button type="submit" disabled={saving}>
              {t('shiftNeeds.form.save')}
            </Button>
          </div>
        </DialogFooter>
      </form>
    </FormProvider>
  );
}

function NoRolesInDepartment() {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">{t('shiftNeeds.form.noRoles')}</p>
      <DialogFooter>
        <CancelButton />
      </DialogFooter>
    </div>
  );
}

function CancelButton() {
  const { t } = useTranslation();

  return (
    <DialogClose asChild>
      <Button type="button" variant="outline">
        {t('shiftNeeds.form.cancel')}
      </Button>
    </DialogClose>
  );
}
