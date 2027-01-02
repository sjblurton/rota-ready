import type { staffMemberNoteSchema, StaffMemberNote } from '@rota-ready/shared';
import type { z } from 'zod';
import type { StaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';

export const notePart: StaffMemberPart<z.input<typeof staffMemberNoteSchema>, StaffMemberNote> = {
  name: 'note',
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
