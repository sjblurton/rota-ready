import type { StaffMemberHours } from '@rota-ready/shared';
import { staffMemberPartName } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import type { StaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';

const hoursFields = [
  { field: 'targetHours', label: 'staff.changed.hours.target' },
  { field: 'maximumHours', label: 'staff.changed.hours.maximum' },
] as const;

export const hoursPart: StaffMemberPart<StaffMemberHours, StaffMemberHours> = {
  name: staffMemberPartName.hours,
  values: ({ targetHours, maximumHours }) => ({ targetHours, maximumHours }),
  fields: hoursFields.map(({ field, label }) => ({
    label,
    of: (staffMember) => String(staffMember[field]),
    sent: (body) => String(body[field]),
    text: (staffMember, t) => String(staffMember[field] ?? t('staff.changed.none')),
  })),
};
