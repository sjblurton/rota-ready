type StaffMemberOfRoles = { id: string; roles: { id: string }[] };

interface StaffMembersByDepartmentInput<T> {
  staffMembers: T[];
  staffMembersOnRotaIds: string[];
  departmentRoleIds: string[];
}

export function staffMembersByDepartment<T extends StaffMemberOfRoles>({
  staffMembers,
  staffMembersOnRotaIds,
  departmentRoleIds,
}: StaffMembersByDepartmentInput<T>) {
  const onRota = new Set(staffMembersOnRotaIds);
  const notOnRota = staffMembers.filter(({ id }) => !onRota.has(id));
  const worksHere = ({ roles }: T) => roles.some((role) => departmentRoleIds.includes(role.id));
  return {
    notOnRota,
    inDepartment: notOnRota.filter(worksHere),
    elsewhere: notOnRota.filter((staffMember) => !worksHere(staffMember)),
  };
}
