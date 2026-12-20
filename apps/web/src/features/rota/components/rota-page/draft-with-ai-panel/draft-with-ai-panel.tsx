import {
  apiErrorCode,
  draftRequestSchema,
  type ApiErrorCode,
  type DraftAllowance,
  type DraftRequest,
} from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import type { TFunction } from 'i18next';
import { useQuery } from '@tanstack/react-query';
import { useId, type Ref } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { HelpLink } from '@/features/help/components/help-link/help-link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shadcn/components/ui/card';
import { Field, FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import { Textarea } from '@/shadcn/components/ui/textarea';
import { draftAllowanceQuery, type RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorCodeMessage } from '@/i18n/api-error-message';
import { draftProgress, draftSpoken } from '@/features/rota/components/rota-page/draft-announcement/draft-announcement';
import { SkippedShifts } from './skipped-shifts/skipped-shifts';
import {
  draftStatus,
  type DraftWithAiControls,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';

function retryCanFix(code: ApiErrorCode | undefined) {
  return code === undefined || code === apiErrorCode.draft_failed || code === apiErrorCode.internal_error;
}

function keepFocusWhenStopGoes(stopButton: HTMLButtonElement) {
  const form = stopButton.form;
  return () => {
    if (document.activeElement !== stopButton) {
      return;
    }
    const instructions = form?.elements.namedItem('instructions');
    if (instructions instanceof HTMLTextAreaElement) {
      instructions.focus();
    }
  };
}

function draftsLeft(t: TFunction, allowance: DraftAllowance) {
  if (allowance.draftsLeft === 0) {
    return t('rota.draft.noDraftsLeft');
  }
  return t('rota.draft.draftsLeft', { count: allowance.draftsLeft, total: allowance.draftsPerMonth });
}

interface DraftWithAiPanelProps {
  ref: Ref<HTMLDivElement>;
  rotaRef: RotaRef;
  controls: DraftWithAiControls;
  isInDialog: boolean;
}

export function DraftWithAiPanel({ ref, rotaRef, controls, isInDialog }: DraftWithAiPanelProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const { state, draft, stop, retry } = controls;
  const form = useForm({ resolver: zodResolver(draftRequestSchema), defaultValues: { instructions: '' } });
  const error = form.formState.errors.instructions;
  const isDrafting = state.status === draftStatus.drafting;
  const shown = draftProgress(t, state);
  const { data: allowance } = useQuery(draftAllowanceQuery(rotaRef));
  const doesNeedCover = allowance?.needsCover === true;
  const hasNoDraftsLeft = allowance?.draftsLeft === 0;

  function onSubmit(request: DraftRequest) {
    draft(request);
    form.setFocus('instructions');
  }

  function onStop() {
    stop();
    form.setFocus('instructions');
  }

  function onRetry() {
    retry();
    form.setFocus('instructions');
  }

  return (
    <Card ref={ref} {...(!isInDialog && { role: 'region', 'aria-labelledby': titleId })}>
      <CardHeader>
        {!isInDialog && (
          <>
            <CardTitle>
              <h3 id={titleId}>{t('rota.draft.title')}</h3>
            </CardTitle>
            <CardDescription>{t('rota.draft.description')}</CardDescription>
          </>
        )}
        <div className="pt-1">
          <HelpLink task="draft-a-week-with-ai" />
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form noValidate className="flex flex-col gap-3" onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}>
          <Field data-invalid={!!error}>
            <FieldLabel htmlFor="draft-instructions">{t('rota.draft.instructions')}</FieldLabel>
            <Textarea
              id="draft-instructions"
              aria-invalid={!!error}
              aria-describedby="draft-instructions-hint draft-instructions-error"
              {...form.register('instructions')}
            />
            <FieldDescription id="draft-instructions-hint">{t('rota.draft.instructionsHint')}</FieldDescription>
            <FieldError id="draft-instructions-error" errors={[error]} />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={isDrafting || doesNeedCover || hasNoDraftsLeft}>
              {t('rota.draft.submit')}
            </Button>
            {isDrafting && (
              <Button ref={keepFocusWhenStopGoes} type="button" variant="outline" onClick={onStop}>
                {t('rota.draft.stop')}
              </Button>
            )}
          </div>
        </form>
        {allowance && (
          <p className="text-sm text-muted-foreground" id="draft-allowance">
            {doesNeedCover ? t('errors.draftNeedsCover') : draftsLeft(t, allowance)}
          </p>
        )}
        {shown && (
          <p className="text-sm" aria-busy={isDrafting}>
            {shown}
          </p>
        )}
        <SkippedShifts skipped={state.skipped} />
        {(state.status === draftStatus.failed || state.status === draftStatus.stopped) && (
          <div className="flex flex-wrap items-center gap-3">
            {state.status === draftStatus.failed && (
              <p className="text-sm text-destructive">{apiErrorCodeMessage(t, state.code)}</p>
            )}
            {retryCanFix(state.status === draftStatus.failed ? state.code : undefined) && (
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                {t('rota.draft.retry')}
              </Button>
            )}
          </div>
        )}
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {draftSpoken(t, state)}
        </div>
      </CardContent>
    </Card>
  );
}
