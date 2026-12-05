export function localDateColumn(localDate: string): Date {
  return new Date(`${localDate}T00:00:00Z`);
}

export function localDateOfColumn(column: Date): string {
  return column.toISOString().slice(0, 10);
}
