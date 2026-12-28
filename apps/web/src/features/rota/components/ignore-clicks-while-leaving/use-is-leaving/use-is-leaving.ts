import { useRouterState } from '@tanstack/react-router';

const addressPartOf = { week: 'pathname', rota: 'href' } as const;

export type Leavable = keyof typeof addressPartOf;

export function useIsLeaving(leaving: Leavable) {
  const part = addressPartOf[leaving];
  return useRouterState({
    select: ({ isLoading, location, resolvedLocation }) => isLoading && location[part] !== resolvedLocation?.[part],
  });
}
