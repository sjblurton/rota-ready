import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { draftFormId, type DraftLayoutProps } from '../draft-layout';

export function PhoneDraftForm({ ref, onSubmit, instructions, draftButton, stopButton, results }: DraftLayoutProps) {
  return (
    <form id={draftFormId} noValidate onSubmit={onSubmit}>
      <DialogBody ref={ref}>
        <HelpLink task="draft-a-week-with-ai" />
        {instructions}
        {results}
      </DialogBody>
      <DialogFooter layout="first-on-own-row">
        {stopButton}
        {draftButton}
      </DialogFooter>
    </form>
  );
}
