import { redirect, type ParsedLocation } from '@tanstack/react-router';

export type ResetTokenLink = { tokenHash: string };

export type ResetPasswordLink = 'expired' | ResetTokenLink;

declare module '@tanstack/react-router' {
  interface HistoryState {
    resetPassword?: ResetPasswordLink;
  }
}

export function takeResetLinkOutOfAddress({ location }: { location: ParsedLocation }) {
  const tokenHash = new URLSearchParams(location.hash).get('token_hash');
  if (tokenHash) {
    throw redirect({ to: '/reset-password', replace: true, state: { resetPassword: { tokenHash } } });
  }
  return { resetPassword: location.state.resetPassword };
}
