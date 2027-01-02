import { bankHolidayAreaSchema, formatLocalDate } from '@rota-ready/shared';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { Button } from '@/shadcn/components/ui/button';
import { Field } from '@/components/field/field';
import { FieldLabel } from '@/components/field-label/field-label';
import { NativeSelect } from '@/components/native-select/native-select';
import { NativeSelectOption } from '@/shadcn/components/ui/native-select';
import { useBankHolidaysSection } from './use-bank-holidays-section';
import { MakeBankHolidayASpecialDayDialog } from '@/features/special-days/components/make-bank-holiday-a-special-day-dialog/make-bank-holiday-a-special-day-dialog';

export function BankHolidaysSection({ venueId }: { venueId: string }) {
  const { t } = useTranslation();
  const id = useId();
  const { areaField, error, isSaving, onSubmit, shown, hasMore, listRef, showMore } = useBankHolidaysSection(venueId);

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-3">
      <h3 id={`${id}-heading`} className="font-medium">
        {t('bankHolidays.title')}
      </h3>
      <p className="text-sm text-muted-foreground">{t('bankHolidays.description')}</p>
      <form noValidate className="flex flex-wrap items-end gap-2" onSubmit={(event) => void onSubmit(event)}>
        <Field data-invalid={!!error} width="hug">
          <FieldLabel htmlFor={`${id}-area`}>{t('bankHolidays.area')}</FieldLabel>
          <NativeSelect id={`${id}-area`} aria-invalid={!!error} aria-describedby={`${id}-error`} {...areaField}>
            {bankHolidayAreaSchema.options.map((area) => (
              <NativeSelectOption key={area} value={area}>
                {t(`bankHolidays.areas.${area}`)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldError id={`${id}-error`} errors={[error]} />
        </Field>
        <Button type="submit" variant="outline" disabled={isSaving}>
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
