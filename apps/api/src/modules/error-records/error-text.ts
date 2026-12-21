const EMAIL_ADDRESS = /[^\s@<>()"',;:]+@[^\s@<>()"',;]+\.[^\s@<>()"',;]+/g;
const BUILD_HASH = /-[\w-]{8}(?=\.(?:js|css|mjs)\b)/g;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const ISO_DATE_TIME = /\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?/g;
const LONG_NUMBER = /\d{4,}/g;

export function withoutEmailAddresses(text: string) {
  return text.replaceAll(EMAIL_ADDRESS, '[email]');
}

export function withoutChangingValues(message: string) {
  return message
    .replaceAll(BUILD_HASH, '-[hash]')
    .replaceAll(UUID, ':id')
    .replaceAll(ISO_DATE_TIME, '[date]')
    .replaceAll(LONG_NUMBER, '#');
}
