import type { staffMemberContactSchema, StaffMemberContact } from '@rota-ready/shared';
import type { z } from 'zod';
import { staffMemberPartName } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import type { StaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';

const contactFields = [
  { field: 'name', label: 'staff.changed.details.name' },
  { field: 'email', label: 'staff.changed.details.email' },
  { field: 'phone', label: 'staff.changed.details.phone' },
] as const;

type ContactValues = z.input<typeof staffMemberContactSchema>;

export const detailsPart: StaffMemberPart<ContactValues, StaffMemberContact> = {
  name: staffMemberPartName.details,
  values: ({ name, email, phone }) => ({ name, email: email ?? '', phone: phone ?? '' }),
  fields: contactFields.map(({ field, label }) => ({
    label,
    of: (staffMember) => staffMember[field] ?? '',
    sent: (body) => body[field] ?? '',
    text: (staffMember, t) => staffMember[field] ?? t('staff.changed.none'),
  })),
};
