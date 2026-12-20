const EMAIL_ADDRESS = /[^\s@<>()"',;:]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]+/g;

export function withoutEmailAddresses(text: string) {
  return text.replaceAll(EMAIL_ADDRESS, '[email]');
}
