export function parseOperatorEmails(raw = ''): readonly string[] {
  return raw
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email !== '');
}

export function isOperatorEmail(operatorEmails: readonly string[], email: string) {
  return operatorEmails.includes(email.trim().toLowerCase());
}
