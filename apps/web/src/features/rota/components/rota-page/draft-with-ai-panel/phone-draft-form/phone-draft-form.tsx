import { DialogBody } from '@/components/dialog-body/dialog-body';
import { DialogFooter } from '@/components/dialog-footer/dialog-footer';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import type { DraftLayoutProps } from '../draft-layout';

export function PhoneDraftForm({ ref, onSubmit, instructions, buttons, results }: DraftLayoutProps) {
  return (
    <form noValidate onSubmit={onSubmit}>
      <DialogBody ref={ref}>
        <HelpLink task="draft-a-week-with-ai" />
        {instructions}
        {results}
      </DialogBody>
      <DialogFooter>{buttons}</DialogFooter>
    </form>
  );
}
