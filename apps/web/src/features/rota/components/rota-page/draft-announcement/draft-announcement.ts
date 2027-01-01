import type { TFunction } from 'i18next';
import { apiErrorCodeMessage } from '@/i18n/api-error-message';
import { draftStatus, type DraftState } from '@/features/rota/components/rota-page/use-draft-with-ai/use-draft-with-ai';

type Shortfalls = Extract<DraftState, { status: 'finished' }>['shortfalls'];

function unmetNote(t: TFunction, shortfalls: Shortfalls) {
  if (shortfalls === null) {
    return t('rota.draft.notChecked');
  }
  if (!shortfalls?.length) {
    return '';
  }
  return t('rota.draft.notMet', { count: shortfalls.length });
}

function withUnmet(t: TFunction, finishLine: string, shortfalls: Shortfalls) {
  return [finishLine, unmetNote(t, shortfalls)].filter(Boolean).join(', ');
}

function failedProgress(t: TFunction, shiftsAdded: number, shortfalls: Shortfalls) {
  if (shiftsAdded === 0 && unmetNote(t, shortfalls) === '') {
    return '';
  }
  return withUnmet(t, t('rota.draft.added', { count: shiftsAdded }), shortfalls);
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
      return withUnmet(t, t('rota.draft.finished', { count: state.shiftsAdded }), state.shortfalls);
    }
    case draftStatus.stopped: {
      return withUnmet(t, t('rota.draft.stopped', { count: state.shiftsAdded }), state.shortfalls);
    }
    case draftStatus.stoppedEarly: {
      return withUnmet(t, t('rota.draft.stoppedEarly', { count: state.shiftsAdded }), state.shortfalls);
    }
    case draftStatus.failed: {
      return failedProgress(t, state.shiftsAdded, state.shortfalls);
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
  if ('shortfalls' in state && state.shortfalls === undefined) {
    return t('rota.draft.reading');
  }
  const skipped = state.skipped.length > 0 ? t('rota.draft.skipped', { count: state.skipped.length }) : '';
  return [draftAnnouncement(t, state), state.status === draftStatus.drafting ? '' : skipped].filter(Boolean).join(', ');
}
