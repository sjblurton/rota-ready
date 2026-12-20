const TOKEN_PLACEHOLDER = ':token';

const TOKEN_IN_A_PATH = /(\/(?:s|staff-links)\/)[^/\s?#:)'"]+/g;

type WithoutStaffLinkTokenArguments = { text: string; token: string };

export function withoutStaffLinkToken({ text, token }: WithoutStaffLinkTokenArguments) {
  const withoutWholeToken =
    token === ''
      ? text
      : text.replaceAll(encodeURIComponent(token), () => TOKEN_PLACEHOLDER).replaceAll(token, () => TOKEN_PLACEHOLDER);
  return withoutWholeToken.replaceAll(
    TOKEN_IN_A_PATH,
    (_match, pathBeforeToken: string) => `${pathBeforeToken}${TOKEN_PLACEHOLDER}`,
  );
}
