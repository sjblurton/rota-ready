export function usualRoleAfterTicking(roleIds: string[], usualRoleId: string) {
  const [first = '', second] = roleIds;
  if (second === undefined) {
    return first;
  }
  return roleIds.includes(usualRoleId) ? usualRoleId : '';
}
