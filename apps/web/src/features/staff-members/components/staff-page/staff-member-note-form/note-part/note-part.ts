import type { staffMemberNoteSchema, StaffMemberNote } from '@rota-ready/shared';
import type { z } from 'zod';
import { staffMemberPartName } from '@/features/staff-members/queries/staff-member-mutations/staff-member-mutations';
import type { StaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';

export const notePart: StaffMemberPart<z.input<typeof staffMemberNoteSchema>, StaffMemberNote> = {
  name: staffMemberPartName.note,
  values: ({ note }) => ({ note: note ?? '' }),
  fields: [
    {
      label: 'staff.changed.note.note',
      of: ({ note }) => note ?? '',
      sent: ({ note }) => note ?? '',
      text: ({ note }, t) => note ?? t('staff.changed.none'),
    },
  ],
};
