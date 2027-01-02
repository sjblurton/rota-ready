import {
  bankHolidayAreaRequestSchema,
  bankHolidayAreaSchema,
  formatLocalDate,
  type BankHolidayAreaRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Button } from '@/shadcn/components/ui/button';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useSetBankHolidayArea } from '@/features/bank-holidays/queries/bank-holiday-mutations/bank-holiday-mutations';
import { useShowMoreBankHolidays } from '@/features/bank-holidays/hooks/use-show-more-bank-holidays/use-show-more-bank-holidays';
import { bankHolidaysQuery } from '@/features/bank-holidays/queries/bank-holiday-queries/bank-holiday-queries';
import { MakeBankHolidayASpecialDayDialog } from '@/features/special-days/components/make-bank-holiday-a-special-day-dialog/make-bank-holiday-a-special-day-dialog';

export function BankHolidaysSection({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const id = useId();
  const { data: bankHolidays } = useSuspenseQuery(bankHolidaysQuery(venueId));
  const form = useForm({
    resolver: zodResolver(bankHolidayAreaRequestSchema),
    defaultValues: { area: bankHolidays.area },
  });
  const save = useSetBankHolidayArea(venueId);
  const { shown, hasMore, listRef, showMore } = useShowMoreBankHolidays<HTMLUListElement>(bankHolidays);
  const error = form.formState.errors.area;

  function onSubmit(request: BankHolidayAreaRequest) {
    save.mutate(request);
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-3">
      <h3 id={`${id}-heading`} className="font-medium">
        {t('bankHolidays.title')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('bankHolidays.description')}</p>
      <form
        noValidate
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
      >
        <Field data-invalid={!!error} width="hug">
          <FieldLabel htmlFor={`${id}-area`}>{t('bankHolidays.area')}</FieldLabel>
          <NativeSelect
            id={`${id}-area`}
            aria-invalid={!!error}
            aria-describedby={`${id}-error`}
            {...form.register('area')}
          >
            {bankHolidayAreaSchema.options.map((area) => (
              <NativeSelectOption key={area} value={area}>
                {t(`bankHolidays.areas.${area}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
        <Button type="submit" variant="outline" disabled={save.isPending}>
          {t('bankHolidays.submit')}
        </Button>
      </form>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('bankHolidays.unavailable')}</p>
      ) : (
        <ul ref={listRef} aria-label={t('bankHolidays.upcoming')} className="divide-y rounded-md border">
          {shown.map((bankHoliday) => (
            <li key={bankHoliday.date} className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-3 py-2">
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="font-medium">{formatLocalDate(bankHoliday.date, { withYear: true })}</span>
                <span className="text-muted-foreground">{bankHoliday.title}</span>
              </span>
              <MakeBankHolidayASpecialDayDialog venueId={venueId} bankHoliday={bankHoliday} />
            </li>
          ))}
        </ul>
      )}
      {hasMore && (
        <FullSizeButton type="button" variant="outline" className="self-start max-lg:self-stretch" onClick={showMore}>
          {t('bankHolidays.showMore')}
        </FullSizeButton>
      )}
    </section>
  );
}
