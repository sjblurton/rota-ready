const EMAIL_ADDRESS = /[^\s@<>()"',;:]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]+/g;

export function withoutEmailAddresses(text: string) {
  return text.replace(EMAIL_ADDRESS, '[email]');
}
