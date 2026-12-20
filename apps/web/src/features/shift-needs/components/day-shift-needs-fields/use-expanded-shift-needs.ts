import type { UsualDayForm } from '@rota-ready/shared';
import { useState } from 'react';
import { useFormContext, useFormState, type FieldArrayWithId } from 'react-hook-form';
import type { FormWithShiftNeeds } from '@/features/shift-needs/components/shift-need-fields/shift-need-fields';

type ShiftNeedRow = FieldArrayWithId<UsualDayForm, 'shiftNeeds'>;

export function useExpandedShiftNeeds(rows: ShiftNeedRow[]) {
  const { control } = useFormContext<FormWithShiftNeeds>();
  const { errors, submitCount } = useFormState({ control, name: 'shiftNeeds' });
  const [expanded, setExpanded] = useState<string[]>([]);
  const [seen, setSeen] = useState(() => ({ rowIds: rows.map(({ id }) => id), submitCount }));
  const added = rows.filter(({ id }) => !seen.rowIds.includes(id)).map(({ id }) => id);
  const wasSubmitted = submitCount !== seen.submitCount;

  if (wasSubmitted || added.length > 0) {
    const withErrors = wasSubmitted ? rows.filter((_, index) => errors.shiftNeeds?.[index]).map(({ id }) => id) : [];
    setSeen({ rowIds: rows.map(({ id }) => id), submitCount });
    setExpanded((previous) => [...new Set([...previous, ...added, ...withErrors])]);
  }

  return { expanded, setExpanded };
}
