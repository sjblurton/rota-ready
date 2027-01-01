import { queryOptions, skipToken, useQuery, type QueryClient } from '@tanstack/react-query';

const noShiftForms = { open: 0, openedSoFar: 0 };

const shiftFormsQuery = queryOptions({
  queryKey: ['shift-forms'],
  queryFn: skipToken,
  initialData: noShiftForms,
  gcTime: Infinity,
});

export function shiftFormsShown(queryClient: QueryClient) {
  return queryClient.getQueryData(shiftFormsQuery.queryKey) ?? noShiftForms;
}

export function countShiftForm(queryClient: QueryClient) {
  queryClient.setQueryData(shiftFormsQuery.queryKey, (forms = noShiftForms) => ({
    open: forms.open + 1,
    openedSoFar: forms.openedSoFar + 1,
  }));
  return () => {
    queryClient.setQueryData(shiftFormsQuery.queryKey, (forms = noShiftForms) => ({ ...forms, open: forms.open - 1 }));
  };
}

export function useIsShiftFormOpen() {
  const { data: isOpen = false } = useQuery({ ...shiftFormsQuery, select: ({ open }) => open > 0 });
  return isOpen;
}
