import { declineFormSchema, shiftResponse, type StaffLinkShift } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field';
import { Input } from '@/shadcn/components/ui/input';
import { useRespondToShift } from '@/features/staff-links/queries/staff-link-mutations/staff-link-mutations';

interface RespondToShiftProps {
  token: string;
  shift: StaffLinkShift;
  day: string;
  times: string;
}

export function RespondToShift({ token, shift, day, times }: RespondToShiftProps) {
  const { t } = useTranslation();
  const confirm = useRespondToShift(token, shift);

  if (shift.started) {
    return <p className="text-sm text-muted-foreground">{t('staffLink.page.started')}</p>;
  }

  return (
    <div className="flex gap-2">
      {shift.response !== shiftResponse.confirmed && (
        <Button
          size="sm"
          disabled={confirm.isPending}
          aria-label={t('staffLink.page.confirmLabel', { day })}
          onClick={() => confirm.mutate({ response: shiftResponse.confirmed })}
        >
          {t('staffLink.page.confirm')}
        </Button>
      )}
      <DeclineShiftDialog token={token} shift={shift} day={day} times={times} />
    </div>
  );
}

function DeclineShiftDialog({ token, shift, day, times }: RespondToShiftProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" aria-label={t('staffLink.page.declineLabel', { day })}>
          {t('staffLink.page.decline')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('staffLink.page.declineTitle', { day })}</DialogTitle>
          <DialogDescription>{t('staffLink.page.declineDescription', { times })}</DialogDescription>
        </DialogHeader>
        <DeclineShiftForm token={token} shift={shift} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

interface DeclineShiftFormProps {
  token: string;
  shift: StaffLinkShift;
  onDone: () => void;
}

function DeclineShiftForm({ token, shift, onDone }: DeclineShiftFormProps) {
  const { t } = useTranslation();
  const id = useId();
  const form = useForm({
    resolver: zodResolver(declineFormSchema),
    defaultValues: { declineReason: shift.declineReason ?? '' },
  });
  const { errors } = form.formState;
  const decline = useRespondToShift(token, shift, { onSuccess: onDone });

  function onSubmit({ declineReason }: z.output<typeof declineFormSchema>) {
    decline.mutate({ response: shiftResponse.declined, declineReason });
  }

  return (
    <form noValidate className="flex flex-col gap-6" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
      <FieldGroup>
        <Field data-invalid={!!errors.declineReason}>
          <FieldLabel htmlFor={`${id}-reason`}>{t('staffLink.page.declineReason')}</FieldLabel>
          <Input
            id={`${id}-reason`}
            aria-invalid={!!errors.declineReason}
            aria-describedby={`${id}-reason-error`}
            {...form.register('declineReason')}
          />
          <FieldError id={`${id}-reason-error`} errors={[errors.declineReason]} />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            {t('staffLink.page.declineCancel')}
          </Button>
        </DialogClose>
        <Button type="submit" variant="destructive" disabled={decline.isPending}>
          {t('staffLink.page.declineSubmit')}
        </Button>
      </DialogFooter>
    </form>
  );
}
