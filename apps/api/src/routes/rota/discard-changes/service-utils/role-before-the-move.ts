import { z } from 'zod';

const editedShiftSchema = z.object({ staffMemberId: z.uuid(), roleId: z.uuid() });

export function roleBeforeTheMove(edits: { before: unknown; after: unknown }[], staffMemberId: string) {
  for (const edit of edits) {
    const before = editedShiftSchema.safeParse(edit.before);
    const after = editedShiftSchema.safeParse(edit.after);
    if (before.data?.staffMemberId === staffMemberId && after.data?.staffMemberId !== staffMemberId) {
      return before.data.roleId;
    }
  }
  return undefined;
}
