import { formatLocalDate, shiftFormValues, type Shift } from '@rota-ready/shared';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shadcn/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shadcn/components/ui/dialog';
import { type ShiftSummary } from './delete-shift-dialog/delete-shift-dialog';
import { EditShiftForm } from './edit-shift-form/edit-shift-form';
import { ShiftWarningDescriptions } from './shift-warning-descriptions/shift-warning-descriptions';
import { ShiftWarningNotes } from './shift-warning-notes/shift-warning-notes';
import { shiftButtonId } from '@/features/rota/components/rota-page/focus-target-ids/focus-target-ids';
import { useShiftWarnings } from '@/features/rota/components/rota-page/rota-grid/use-shift-warnings/use-shift-warnings';
import { useRotaWeek, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';

interface EditShiftDialogProps {
  rotaRef: RotaRef;
  shift: Shift;
  times: string;
}

export function EditShiftDialog({ rotaRef, shift, times }: EditShiftDialogProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { staffMembers, timeZone } = useRotaWeek(rotaRef);
  const warnings = useShiftWarnings(rotaRef, shift);
  const summary: ShiftSummary = {
    name: staffMembers.find((staffMember) => staffMember.id === shift.staffMemberId)?.name,
    day: formatLocalDate(shiftFormValues({ shift, timeZone }).date),
    times,
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-auto px-1 py-0.5 font-normal"
          aria-label={t('rota.editShift.label', summary)}
          id={shiftButtonId(shift.id)}
          aria-describedby={warnings.describedBy}
        >
          {times}
        </Button>
      </DialogTrigger>
      <ShiftWarningDescriptions sentences={warnings.sentences} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('rota.editShift.title')}</DialogTitle>
          <DialogDescription>{t('rota.editShift.description', summary)}</DialogDescription>
        </DialogHeader>
        <ShiftWarningNotes sentences={warnings.sentencesTheFormDoesNotShow} />
        <EditShiftForm rotaRef={rotaRef} shift={shift} summary={summary} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
