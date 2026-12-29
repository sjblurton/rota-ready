const KEY_PREFIX = 'rota-ready:staff-app-token:';

function storageKey(staffMemberId: string) {
  return `${KEY_PREFIX}${staffMemberId}`;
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

function storedKeys() {
  try {
    return Object.keys(localStorage);
  } catch {
    return [];
  }
}

export function staffMemberIdOfToken(token: string) {
  const staffMemberIds = storedKeys()
    .filter((key) => key.startsWith(KEY_PREFIX))
    .map((key) => key.slice(KEY_PREFIX.length));
  return staffMemberIds.find((staffMemberId) => staffAppToken(staffMemberId) === token) ?? null;
}
