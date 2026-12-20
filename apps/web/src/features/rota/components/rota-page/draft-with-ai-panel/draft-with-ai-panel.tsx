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
import { SkippedShifts } from './skipped-shifts/skipped-shifts';
import { draftStatus, useDraftWithAi, type DraftState } from './use-draft-with-ai/use-draft-with-ai';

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

function progress(t: TFunction, state: DraftState): string {
  switch (state.status) {
    case draftStatus.idle: {
      return '';
    }
    case draftStatus.drafting: {
      return state.shiftsAdded === 0 ? t('rota.draft.reading') : t('rota.draft.added', { count: state.shiftsAdded });
    }
    case draftStatus.finished: {
      return t('rota.draft.finished', { count: state.shiftsAdded });
    }
    case draftStatus.stopped: {
      return t('rota.draft.stopped', { count: state.shiftsAdded });
    }
    case draftStatus.stoppedEarly: {
      return t('rota.draft.stoppedEarly', { count: state.shiftsAdded });
    }
    case draftStatus.failed: {
      return state.shiftsAdded === 0 ? '' : t('rota.draft.added', { count: state.shiftsAdded });
    }
  }
}

function draftsLeft(t: TFunction, allowance: DraftAllowance) {
  if (allowance.draftsLeft === 0) {
    return t('rota.draft.noDraftsLeft');
  }
  return t('rota.draft.draftsLeft', { count: allowance.draftsLeft, total: allowance.draftsPerMonth });
}

function announcement(t: TFunction, state: DraftState): string {
  switch (state.status) {
    case draftStatus.idle: {
      return '';
    }
    case draftStatus.drafting: {
      return t('rota.draft.reading');
    }
    case draftStatus.finished:
    case draftStatus.stopped:
    case draftStatus.stoppedEarly: {
      return progress(t, state);
    }
    case draftStatus.failed: {
      return [apiErrorCodeMessage(t, state.code), progress(t, state)].filter(Boolean).join(' ');
    }
  }
}

function spoken(t: TFunction, state: DraftState): string {
  const skipped = state.skipped.length > 0 ? t('rota.draft.skipped', { count: state.skipped.length }) : '';
  return [announcement(t, state), state.status === draftStatus.drafting ? '' : skipped].filter(Boolean).join(', ');
}

interface DraftWithAiPanelProps {
  rotaRef: RotaRef;
}

export function DraftWithAiPanel({ rotaRef }: DraftWithAiPanelProps) {
  const { t } = useTranslation();
  const { state, draft, stop, retry } = useDraftWithAi(rotaRef);
  const form = useForm({ resolver: zodResolver(draftRequestSchema), defaultValues: { instructions: '' } });
  const error = form.formState.errors.instructions;
  const isDrafting = state.status === draftStatus.drafting;
  const shown = progress(t, state);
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
    <Card role="region" aria-labelledby="draft-title">
      <CardHeader>
        <CardTitle>
          <h3 id="draft-title">{t('rota.draft.title')}</h3>
        </CardTitle>
        <CardDescription>{t('rota.draft.description')}</CardDescription>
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
          {spoken(t, state)}
        </div>
      </CardContent>
    </Card>
  );
}
