import { useRouterState } from '@tanstack/react-router';

const STAFF_PAGE_ROUTES = new Set<string>(['/s/$token', '/my-shifts/$staffMemberId']);

export function useIsOnStaffPage() {
  return useRouterState({ select: (state) => state.matches.some((match) => STAFF_PAGE_ROUTES.has(match.routeId)) });
}
