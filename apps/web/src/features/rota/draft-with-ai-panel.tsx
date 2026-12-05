import { apiErrorCode, draftRequestSchema, rotaStatus, type ApiErrorCode, type DraftRequest } from '@rota-ready/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSuspenseQuery } from '@tanstack/react-query';
import type { TFunction } from 'i18next';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { draftStatus, useDraftWithAi, type DraftState } from '@/features/rota/draft-with-ai';
import { rotaQuery, type RotaRef } from '@/features/rota/rota-queries';
import { venueQuery } from '@/features/venues/venue-queries';
import { apiErrorCodeMessage } from '@/i18n/api-error-message';

function retryCanFix(code: ApiErrorCode | undefined) {
  return code === undefined || code === apiErrorCode.draft_failed || code === apiErrorCode.internal_error;
}

function keepFocusWhenStopGoes(stopButton: HTMLButtonElement) {
  const form = stopButton.form;
  return () => {
    if (document.activeElement !== stopButton) return;
    const instructions = form?.elements.namedItem('instructions');
    if (instructions instanceof HTMLTextAreaElement) instructions.focus();
  };
}

function progress(t: TFunction, state: DraftState): string {
  switch (state.status) {
    case draftStatus.idle:
      return '';
    case draftStatus.drafting:
      return state.shiftsAdded === 0 ? t('rota.draft.reading') : t('rota.draft.added', { count: state.shiftsAdded });
    case draftStatus.finished:
      return t('rota.draft.finished', { count: state.shiftsAdded });
    case draftStatus.stopped:
      return t('rota.draft.stopped', { count: state.shiftsAdded });
    case draftStatus.failed:
      return state.shiftsAdded === 0 ? '' : t('rota.draft.added', { count: state.shiftsAdded });
  }
}

function announcement(t: TFunction, state: DraftState): string {
  switch (state.status) {
    case draftStatus.idle:
      return '';
    case draftStatus.drafting:
      return t('rota.draft.reading');
    case draftStatus.finished:
    case draftStatus.stopped:
      return progress(t, state);
    case draftStatus.failed:
      return [apiErrorCodeMessage(t, state.code), progress(t, state)].filter(Boolean).join(' ');
  }
}

function DraftPanel({ rotaRef }: { rotaRef: RotaRef }) {
  const { t } = useTranslation();
  const { state, draft, stop, retry } = useDraftWithAi(rotaRef);
  const form = useForm({ resolver: zodResolver(draftRequestSchema), defaultValues: { instructions: '' } });
  const error = form.formState.errors.instructions;
  const drafting = state.status === draftStatus.drafting;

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
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <form noValidate className="flex flex-col gap-3" onSubmit={form.handleSubmit(onSubmit)}>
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
            <Button type="submit" disabled={drafting}>
              {t('rota.draft.submit')}
            </Button>
            {drafting && (
              <Button ref={keepFocusWhenStopGoes} type="button" variant="outline" onClick={onStop}>
                {t('rota.draft.stop')}
              </Button>
            )}
          </div>
        </form>
        {progress(t, state) && (
          <p className="text-sm" aria-busy={drafting}>
            {progress(t, state)}
          </p>
        )}
        {state.status === draftStatus.failed && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-destructive">{apiErrorCodeMessage(t, state.code)}</p>
            {retryCanFix(state.code) && (
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                {t('rota.draft.retry')}
              </Button>
            )}
          </div>
        )}
        <div aria-live="polite" aria-atomic="true" className="sr-only">
          {announcement(t, state)}
        </div>
      </CardContent>
    </Card>
  );
}

interface DraftWithAiProps {
  rotaRef: RotaRef;
  weekStarted: boolean;
}

export function DraftWithAi({ rotaRef, weekStarted }: DraftWithAiProps) {
  const { t } = useTranslation();
  const { data: venue } = useSuspenseQuery(venueQuery(rotaRef.venueId));
  const { data: rota } = useSuspenseQuery(rotaQuery(rotaRef));
  const [open, setOpen] = useState(false);

  if (!venue.canDraftRota || weekStarted || rota.status !== rotaStatus.draft) return null;

  return (
    <>
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {t('rota.draft.button')}
      </Button>
      {open && (
        <div className="basis-full">
          <DraftPanel rotaRef={rotaRef} />
        </div>
      )}
    </>
  );
}
