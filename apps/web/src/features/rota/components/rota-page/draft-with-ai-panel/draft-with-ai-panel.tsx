import type { DraftAllowance } from '@rota-ready/shared';
import type { TFunction } from 'i18next';
import type { ReactNode, Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { DestructiveButton } from '@/components/destructive-button/destructive-button';
import { FieldError } from '@/components/field-error/field-error';
import { Button } from '@/shadcn/components/ui/button';
import { Field, FieldDescription, FieldLabel } from '@/shadcn/components/ui/field';
import { Textarea } from '@/components/textarea/textarea';
import type { RotaRef } from '@/features/rota/queries/rota-queries/rota-queries';
import { apiErrorCodeMessage } from '@/i18n/api-error-message';
import { draftProgress, draftSpoken } from '@/features/rota/components/rota-page/draft-announcement/draft-announcement';
import { SkippedShifts } from './skipped-shifts/skipped-shifts';
import { ShiftNeedShortfalls } from './shift-need-shortfalls/shift-need-shortfalls';
import {
  draftStatus,
  retryCanFix,
  type DraftWithAiControls,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';
import { FullSizeButton } from '@/components/full-size-button/full-size-button';
import { usePhoneLayout } from '@/lib/phone-layout/phone-layout';
import { ComputerDraftCard } from './computer-draft-card/computer-draft-card';
import { PhoneDraftForm } from './phone-draft-form/phone-draft-form';
import { draftFormId } from './draft-layout';
import { useDraftPanel } from './use-draft-panel/use-draft-panel';

function keepFocusWhenButtonGoes(button: HTMLButtonElement) {
  const form = button.form;
  return () => {
    if (document.activeElement !== button) {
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
  children?: ReactNode;
}

export function DraftWithAiPanel({ ref, rotaRef, controls, children }: DraftWithAiPanelProps) {
  const { t } = useTranslation();
  const isPhone = usePhoneLayout();
  const { state } = controls;
  const {
    register,
    error,
    handleSubmit,
    onStop,
    onRetry,
    onCheckShortfalls,
    canCheckShortfallsAgain,
    isDrafting,
    cleared,
    shortfalls,
    allowance,
  } = useDraftPanel(rotaRef, controls);
  const keepFocus = isPhone ? undefined : keepFocusWhenButtonGoes;
  const shown = draftProgress(t, state, shortfalls === null ? null : shortfalls?.length);
  const doesNeedCover = allowance?.needsCover === true;
  const hasNoDraftsLeft = allowance?.draftsLeft === 0;

  const instructions = (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="draft-instructions">{t('rota.draft.instructions')}</FieldLabel>
      <Textarea
        id="draft-instructions"
        aria-invalid={!!error}
        aria-describedby="draft-instructions-hint draft-instructions-error"
        {...register('instructions')}
      />
      <FieldDescription id="draft-instructions-hint">{t('rota.draft.instructionsHint')}</FieldDescription>
      <FieldError id="draft-instructions-error" errors={[error]} />
    </Field>
  );
  const draftButton = (
    <Button type="submit" disabled={isDrafting || doesNeedCover || hasNoDraftsLeft}>
      {t('rota.draft.submit')}
    </Button>
  );
  const stopButton = isDrafting && (
    <Button ref={keepFocus} type="button" variant="outline" onClick={onStop}>
      {t('rota.draft.stop')}
    </Button>
  );
  const results = (
    <>
      {(state.status === draftStatus.failed || state.status === draftStatus.stopped) && (
        <div className="flex flex-wrap items-center gap-3">
          {state.status === draftStatus.failed && (
            <p className="text-sm text-destructive">{apiErrorCodeMessage(t, state.code)}</p>
          )}
          {retryCanFix(state.status === draftStatus.failed ? state.code : undefined) && (
            <FullSizeButton type="button" variant="outline" size="sm" onClick={onRetry}>
              {t('rota.draft.retry')}
            </FullSizeButton>
          )}
        </div>
      )}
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
      <div role="status" className="empty:sr-only">
        {state.status === draftStatus.finished && state.reply && (
          <p className="text-sm wrap-break-word whitespace-pre-line">{state.reply}</p>
        )}
      </div>
      {cleared.removedText && <p className="text-sm">{cleared.removedText}</p>}
      <ShiftNeedShortfalls shortfalls={shortfalls} />
      <SkippedShifts skipped={state.skipped} />
      {cleared.canClear && !isDrafting && (
        <DestructiveButton
          ref={keepFocus}
          type="button"
          form={draftFormId}
          className={isPhone ? 'h-auto min-h-11 w-full shrink text-base whitespace-normal' : 'w-fit'}
          aria-haspopup="dialog"
          onClick={cleared.ask}
        >
          {t('rota.draft.clear.button')}
        </DestructiveButton>
      )}
      {canCheckShortfallsAgain && (
        <FullSizeButton
          ref={keepFocus}
          type="button"
          form={draftFormId}
          variant="outline"
          size="sm"
          className="w-fit"
          onClick={onCheckShortfalls}
        >
          {t('rota.draft.checkShortfalls')}
        </FullSizeButton>
      )}
      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {cleared.removedText ?? draftSpoken(t, state)}
      </div>
    </>
  );
  const Layout = isPhone ? PhoneDraftForm : ComputerDraftCard;

  return (
    <Layout
      ref={ref}
      onSubmit={(event) => void handleSubmit(event)}
      instructions={instructions}
      draftButton={draftButton}
      stopButton={stopButton}
      results={results}
    >
      {children}
    </Layout>
  );
}
