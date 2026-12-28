function storageKey(staffMemberId: string) {
  return `rota-ready:staff-app-token:${staffMemberId}`;
}

type RememberStaffAppTokenArguments = { staffMemberId: string; token: string };

export function rememberStaffAppToken({ staffMemberId, token }: RememberStaffAppTokenArguments) {
  try {
    localStorage.setItem(storageKey(staffMemberId), token);
  } catch {
    return;
  }
}

export function staffAppToken(staffMemberId: string) {
  try {
    return localStorage.getItem(storageKey(staffMemberId));
  } catch {
    return null;
  }
}
