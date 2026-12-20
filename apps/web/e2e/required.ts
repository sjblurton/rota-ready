export function required<T>(value: T | null | undefined, missing: string): T {
  if (value === null || value === undefined) {
    throw new Error(missing);
  }
  return value;
}
