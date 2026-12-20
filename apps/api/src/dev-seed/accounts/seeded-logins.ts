export const SEEDED_PASSWORD = 'seeded';
export const DEV_EMAIL = 'dev@seeded.com';
export const MANAGER_EMAIL = 'manager@seeded.com';

export function seededEmails(ticket: string | undefined) {
  if (!ticket) {
    return [DEV_EMAIL, MANAGER_EMAIL];
  }
  return [DEV_EMAIL, MANAGER_EMAIL, `${ticket}@seeded.com`];
}

type LoginBlockArguments = { emails: string[]; webUrl: string };

export function loginBlock({ emails, webUrl }: LoginBlockArguments) {
  const rule = '='.repeat(44);
  return [
    '',
    rule,
    '  Log in to the seeded app',
    rule,
    ...emails.map((email) => `  Email     ${email}`),
    `  Password  ${SEEDED_PASSWORD}`,
    `  Web app   ${webUrl}`,
    rule,
  ].join('\n');
}
