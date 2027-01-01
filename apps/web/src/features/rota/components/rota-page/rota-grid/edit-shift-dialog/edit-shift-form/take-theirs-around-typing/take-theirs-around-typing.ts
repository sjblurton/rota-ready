import type { shiftFormSchema, ShiftRequest } from '@rota-ready/shared';
import type { DefaultValues, UseFormReturn } from 'react-hook-form';
import type { z } from 'zod';

type ShiftFormInput = z.input<ReturnType<typeof shiftFormSchema>>;

const oneChoiceFields = [
  ['endTime', 'untilClose'],
  ['staffMemberId', 'roleId'],
] as const;

type TakeTheirsArguments = {
  form: UseFormReturn<ShiftFormInput, unknown, ShiftRequest>;
  theirs: DefaultValues<ShiftFormInput>;
};

export function takeTheirsAroundTyping({ form, theirs }: TakeTheirsArguments) {
  const typed = form.getValues();
  const { dirtyFields } = form.formState;
  const typedChoices = oneChoiceFields.filter((choice) => choice.some((name) => dirtyFields[name]));
  form.reset(theirs, { keepDirtyValues: true });
  for (const name of typedChoices.flat()) {
    form.setValue(name, typed[name], { shouldDirty: true });
  }
}
