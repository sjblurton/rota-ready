import type { Department, SpecialDayForm } from '@rota-ready/shared';
import { useState } from 'react';
import { useFormContext, useFormState } from 'react-hook-form';

export function useExpandedDepartments(departments: Department[]) {
  const { control } = useFormContext<SpecialDayForm>();
  const { errors, submitCount } = useFormState({ control, name: 'departments' });
  const [expanded, setExpanded] = useState<string[]>([]);
  const [seenSubmitCount, setSeenSubmitCount] = useState(submitCount);

  if (submitCount !== seenSubmitCount) {
    const withErrors = departments.filter((_, index) => errors.departments?.[index]).map(({ id }) => id);
    setSeenSubmitCount(submitCount);
    setExpanded((previous) => [...new Set([...previous, ...withErrors])]);
  }

  return { expanded, setExpanded };
}
