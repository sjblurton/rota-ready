export function neighbourOf<T extends { id: string }>(items: T[], id: string) {
  const index = items.findIndex((item) => item.id === id);
  return items[index + 1] ?? items[index - 1];
}
