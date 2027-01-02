import { useRouterState } from '@tanstack/react-router';

declare module '@tanstack/react-router' {
  interface HistoryState {
    fromStaffPage?: boolean;
  }
}

export function useIsFromStaffPage() {
  return useRouterState({ select: (state) => state.location.state.fromStaffPage === true });
}
