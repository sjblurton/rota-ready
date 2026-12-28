import { useRouterState } from '@tanstack/react-router';

export function useIsLeavingRota() {
  return useRouterState({
    select: ({ isLoading, location, resolvedLocation }) => isLoading && location.href !== resolvedLocation?.href,
  });
}
