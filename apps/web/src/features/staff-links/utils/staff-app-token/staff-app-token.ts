function storageKey(staffMemberId: string) {
  return `rota-ready:staff-app-token:${staffMemberId}`;
}

type RememberStaffAppTokenArguments = { staffMemberId: string; token: string };

export function rememberStaffAppToken({ staffMemberId, token }: RememberStaffAppTokenArguments) {
  localStorage.setItem(storageKey(staffMemberId), token);
}

export function staffAppToken(staffMemberId: string) {
  return localStorage.getItem(storageKey(staffMemberId));
}
