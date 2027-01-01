import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Checkbox } from '@/shadcn/components/ui/checkbox';
import { Field } from '@/components/field/field';
import { FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import type { CloseOfShiftDepartment } from '@/features/rota/components/rota-page/rota-grid/shift-department-close/shift-department-close';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { ShiftEndTimeField } from './shift-end-time-field/shift-end-time-field';
import { useShiftEndField } from './use-shift-end-field';

type ShiftEndFieldProps = {
  rotaRef: RotaRef;
  closeOfShiftDepartment: CloseOfShiftDepartment;
  ignoredShiftId: string | undefined;
};

export function ShiftEndField({ rotaRef, closeOfShiftDepartment, ignoredShiftId }: ShiftEndFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const errorId = `${id}-error`;
  const end = useShiftEndField(closeOfShiftDepartment);
  const describedBy = end.isInvalid ? errorId : undefined;

  return (
    <>
      <ShiftEndTimeField
        rotaRef={rotaRef}
        ignoredShiftId={ignoredShiftId}
        timeZone={end.timeZone}
        errorId={errorId}
        untilClose={end.untilCloseEnd}
      />
      <div className="flex w-full flex-col gap-2">
        <Field orientation="horizontal">
          <Checkbox
            id={id}
            className="max-lg:size-6 max-lg:[&_span>svg]:size-4.5"
            checked={end.isChecked}
            onCheckedChange={end.onCheckedChange}
            disabled={end.isDisabled}
            aria-invalid={end.isInvalid}
            aria-describedby={end.isDisabled ? `${id}-after-close` : describedBy}
          />
          <FieldLabel htmlFor={id} className="flex-none! font-normal">
            {t('rota.shift.untilClose')}
          </FieldLabel>
          {end.isDisabled && (
            <FieldDescription id={`${id}-after-close`}>{t('rota.shift.untilCloseStartsAfterClose')}</FieldDescription>
          )}
        </Field>
        <div className={end.isChecked ? 'min-h-[2lh] text-sm leading-normal' : 'empty:hidden'}>
          <FieldError id={errorId} errors={[end.shownError]} />
          {end.closeSentence && <FieldDescription>{end.closeSentence}</FieldDescription>}
        </div>
      </div>
    </>
  );
}
