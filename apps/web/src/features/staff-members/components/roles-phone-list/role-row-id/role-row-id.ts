export function roleRowId({ prefix, roleId }: { prefix: string; roleId: string }) {
  return `${prefix}-${roleId}`;
}
