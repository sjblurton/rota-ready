export const staffMemberSection = {
  details: 'details',
  roles: 'roles',
  hours: 'hours',
  note: 'note',
  unavailable: 'unavailable',
} as const;

export type StaffMemberSection = (typeof staffMemberSection)[keyof typeof staffMemberSection];
