import { staffMemberNoteSchema, type StaffMember, type StaffMemberNote } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { z } from 'zod';
import { useSaveStaffMemberPart } from '@/features/staff-members/components/staff-page/use-save-staff-member-part/use-save-staff-member-part';
import { toastApiError } from '@/lib/api-error-toast/api-error-toast';
import { useFocusOnMount } from '@/lib/use-focus-on-mount/use-focus-on-mount';
import { useUnsavedChangesRef } from '@/lib/use-unsaved-changes-ref/use-unsaved-changes-ref';
import { notePart } from './note-part/note-part';

type UseStaffMemberNoteFormArguments = { venueId: string; staffMember: StaffMember; onDone: () => void };

export function useStaffMemberNoteForm({ venueId, staffMember, onDone }: UseStaffMemberNoteFormArguments) {
  const { t } = useTranslation();
  const form = useForm<z.input<typeof staffMemberNoteSchema>, unknown, StaffMemberNote>({
    resolver: zodResolver(staffMemberNoteSchema),
    defaultValues: notePart.values(staffMember),
  });
  const note = useWatch({ control: form.control, name: 'note' }) ?? '';
  const { save, isSaving } = useSaveStaffMemberPart({
    venueId,
    staffMember,
    part: notePart,
    form,
    onDone,
    onFailure: (error) => toastApiError(t, error),
  });
  const unsavedChangesRef = useUnsavedChangesRef({ hasChanges: form.formState.isDirty, isSaving });

  useFocusOnMount(form.setFocus, 'note');

  return { form, note, saveNote: save, isSaving, unsavedChangesRef };
}
