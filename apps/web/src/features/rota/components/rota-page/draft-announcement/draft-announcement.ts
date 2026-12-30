import type { TFunction } from 'i18next';
import { apiErrorCodeMessage } from '@/i18n/api-error-message';
import { draftStatus, type DraftState } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';

function unmetNote(t: TFunction, unmetShiftNeeds: number | null) {
  if (unmetShiftNeeds === null) {
    return t('rota.draft.notChecked');
  }
  if (unmetShiftNeeds === 0) {
    return '';
  }
  return t('rota.draft.notMet', { count: unmetShiftNeeds });
}

function withUnmet(t: TFunction, finishLine: string, unmetShiftNeeds: number | null) {
  return [finishLine, unmetNote(t, unmetShiftNeeds)].filter(Boolean).join(', ');
}

export function draftProgress(t: TFunction, state: DraftState): string {
  if (state.areShiftsCleared) {
    return '';
  }
  switch (state.status) {
    case draftStatus.idle: {
      return '';
    }
    case draftStatus.drafting: {
      return state.shiftsAdded === 0 ? t('rota.draft.reading') : t('rota.draft.added', { count: state.shiftsAdded });
    }
    case draftStatus.finished: {
      return withUnmet(t, t('rota.draft.finished', { count: state.shiftsAdded }), state.unmetShiftNeeds);
    }
    case draftStatus.stopped: {
      return t('rota.draft.stopped', { count: state.shiftsAdded });
    }
    case draftStatus.stoppedEarly: {
      return withUnmet(t, t('rota.draft.stoppedEarly', { count: state.shiftsAdded }), state.unmetShiftNeeds);
    }
    case draftStatus.failed: {
      return state.shiftsAdded === 0 ? '' : t('rota.draft.added', { count: state.shiftsAdded });
    }
  }
}

export function draftAnnouncement(t: TFunction, state: DraftState): string {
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
      return draftProgress(t, state);
    }
    case draftStatus.failed: {
      return [apiErrorCodeMessage(t, state.code), draftProgress(t, state)].filter(Boolean).join(' ');
    }
  }
}

export function draftSpoken(t: TFunction, state: DraftState): string {
  const skipped = state.skipped.length > 0 ? t('rota.draft.skipped', { count: state.skipped.length }) : '';
  return [draftAnnouncement(t, state), state.status === draftStatus.drafting ? '' : skipped].filter(Boolean).join(', ');
}
