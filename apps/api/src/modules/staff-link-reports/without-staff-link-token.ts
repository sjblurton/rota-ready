export const TOKEN_PLACEHOLDER = ':token';

const TOKEN_IN_A_PATH = /(\/(?:s|staff-links)\/)[^/\s?#:)'"]+/g;

export function withoutStaffLinkToken(text: string, token: string) {
  const withoutWholeToken =
    token === ''
      ? text
      : text.replaceAll(encodeURIComponent(token), TOKEN_PLACEHOLDER).replaceAll(token, TOKEN_PLACEHOLDER);
  return withoutWholeToken.replace(TOKEN_IN_A_PATH, `$1${TOKEN_PLACEHOLDER}`);
}
