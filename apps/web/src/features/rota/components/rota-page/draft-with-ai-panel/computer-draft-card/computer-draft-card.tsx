import { ApiStatusMessage } from '@/components/api-status-message/api-status-message';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { Card } from '@/components/card/card';
import { CardContent } from '@/components/card-content/card-content';
import { CardHeader } from '@/components/card-header/card-header';
import { draftFormId, type DraftLayoutProps } from '../draft-layout';

export function ComputerDraftCard({
  ref,
  onSubmit,
  instructions,
  draftButton,
  stopButton,
  results,
  children,
}: DraftLayoutProps) {
  return (
    <Card ref={ref}>
      <CardHeader>
        {children}
        <div className="pt-1">
          <HelpLink task="draft-a-week-with-ai" />
        </div>
      </CardHeader>
      <CardContent layout="stack">
        <form id={draftFormId} noValidate className="flex flex-col gap-3" onSubmit={onSubmit}>
          {instructions}
          <div className="flex flex-wrap gap-2">
            {draftButton}
            {stopButton}
          </div>
        </form>
        {results}
        <ApiStatusMessage layout="line" />
      </CardContent>
    </Card>
  );
}
