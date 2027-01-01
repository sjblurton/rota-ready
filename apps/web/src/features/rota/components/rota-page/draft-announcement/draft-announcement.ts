import type { TFunction } from 'i18next';
import { apiErrorCodeMessage } from '@/i18n/api-error-message';
import {
  draftStatus,
  type DraftState,
  type UnmetCount,
} from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';

function unmetNote(t: TFunction, unmet: UnmetCount) {
  if (unmet === undefined) {
    return t('rota.draft.checking');
  }
  if (unmet === null) {
    return t('rota.draft.notChecked');
  }
  return unmet === 0 ? '' : t('rota.draft.notMet', { count: unmet });
}

function withUnmet(t: TFunction, finishLine: string, unmet: UnmetCount) {
  return [finishLine, unmetNote(t, unmet)].filter(Boolean).join(', ');
}

type FailedProgressArguments = { shiftsAdded: number; unmet: UnmetCount };

function failedProgress(t: TFunction, { shiftsAdded, unmet }: FailedProgressArguments) {
  if (shiftsAdded === 0 && unmetNote(t, unmet) === '') {
    return '';
  }
  return withUnmet(t, t('rota.draft.added', { count: shiftsAdded }), unmet);
}

export function draftProgress(t: TFunction, state: DraftState, unmet: UnmetCount): string {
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
      return withUnmet(t, t('rota.draft.finished', { count: state.shiftsAdded }), unmet);
    }
    case draftStatus.stopped: {
      return withUnmet(t, t('rota.draft.stopped', { count: state.shiftsAdded }), unmet);
    }
    case draftStatus.stoppedEarly: {
      return withUnmet(t, t('rota.draft.stoppedEarly', { count: state.shiftsAdded }), unmet);
    }
    case draftStatus.failed: {
      return failedProgress(t, { shiftsAdded: state.shiftsAdded, unmet });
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
      return draftProgress(t, state, state.spokenUnmet);
    }
    case draftStatus.failed: {
      return [apiErrorCodeMessage(t, state.code), draftProgress(t, state, state.spokenUnmet)].filter(Boolean).join(' ');
    }
  }
}

export function draftSpoken(t: TFunction, state: DraftState): string {
  if ('spokenUnmet' in state && state.spokenUnmet === undefined) {
    return t('rota.draft.reading');
  }
  const skipped = state.skipped.length > 0 ? t('rota.draft.skipped', { count: state.skipped.length }) : '';
  return [draftAnnouncement(t, state), state.status === draftStatus.drafting ? '' : skipped].filter(Boolean).join(', ');
}
