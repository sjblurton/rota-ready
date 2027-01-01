import {
  draftEventName,
  apiErrorCode,
  type ApiErrorCode,
  type DraftBody,
  type ReceivedDraftEvent,
  type ReceivedSkippedShift,
  usageEventName,
} from '@rota-ready/shared';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useReducer, useRef } from 'react';
import {
  draftPath,
  draftShortfallsQuery,
  refetchDraftAllowance,
  refetchRotaAfterShiftsChange,
  refetchOrForgetRota,
  addShiftToRota,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { ApiError, apiPostStream } from '@/lib/api/api';
import { recordUsageEvent } from '@/lib/usage/usage';
import { createEventStreamParser } from '@/lib/event-stream/event-stream';
import { draftEventsFrom } from '@/features/rota/components/rota-page/draft-events-from/draft-events-from';

export const draftStatus = {
  idle: 'idle',
  drafting: 'drafting',
  finished: 'finished',
  stoppedEarly: 'stoppedEarly',
  stopped: 'stopped',
  failed: 'failed',
} as const;

interface DraftCounts {
  shiftsAdded: number;
  skipped: ReceivedSkippedShift[];
  areShiftsCleared?: true;
}

type DraftEventData<Name extends ReceivedDraftEvent['event']> = Extract<ReceivedDraftEvent, { event: Name }>['data'];

export type UnmetCount = number | null | undefined;

type Summary = { canReadShortfalls: boolean; spokenUnmet: UnmetCount };

export type DraftState =
  | ({ status: 'idle' | 'drafting' } & DraftCounts)
  | ({ status: 'stopped' } & DraftCounts & Summary)
  | ({ status: 'finished' } & DraftCounts & DraftEventData<'done'> & Summary)
  | ({ status: 'stoppedEarly' } & DraftCounts & DraftEventData<'stopped_early'> & Summary)
  | ({ status: 'failed'; code: ApiErrorCode | undefined } & DraftCounts & Summary);

const draftActionName = {
  started: 'started',
  stopped: 'stopped',
  shiftsCleared: 'shiftsCleared',
  shortfallsRead: 'shortfallsRead',
} as const;

type DraftEnd =
  | Extract<ReceivedDraftEvent, { event: 'done' | 'stopped_early' }>
  | { event: typeof draftActionName.stopped }
  | { event: 'error'; data: { code: ApiErrorCode | undefined } };

type DraftProgressEvent = Extract<ReceivedDraftEvent, { event: 'shift' | 'skipped' }>;

type DraftAction =
  | DraftProgressEvent
  | (DraftEnd & Summary)
  | { event: typeof draftActionName.started; skipped: ReceivedSkippedShift[] }
  | { event: typeof draftActionName.shiftsCleared }
  | ({ event: typeof draftActionName.shortfallsRead } & Pick<Summary, 'spokenUnmet'>);

function failedWith(code: ApiErrorCode | undefined): DraftEnd {
  return { event: draftEventName.error, data: { code } };
}

export function retryCanFix(code: ApiErrorCode | undefined) {
  return code === undefined || code === apiErrorCode.draft_failed || code === apiErrorCode.internal_error;
}

function isDraftEnd(event: ReceivedDraftEvent | DraftEnd): event is DraftEnd {
  return event.event !== draftEventName.shift && event.event !== draftEventName.skipped;
}

function didDraftRun(end: DraftEnd) {
  return end.event !== draftEventName.error || retryCanFix(end.data.code);
}

function mayStillBeSaving(end: DraftEnd) {
  return end.event === draftActionName.stopped || (end.event === draftEventName.error && end.data.code === undefined);
}

async function readShortfalls(queryClient: QueryClient, rotaRef: RotaRef) {
  const shortfallsQuery = draftShortfallsQuery(rotaRef);
  await queryClient.cancelQueries({ queryKey: shortfallsQuery.queryKey });
  return queryClient.query(shortfallsQuery).catch(() => null);
}

function withSkipped(listed: ReceivedSkippedShift[], shift: ReceivedSkippedShift) {
  const shiftText = JSON.stringify(shift);
  return listed.some((each) => JSON.stringify(each) === shiftText) ? listed : [...listed, shift];
}

const idleDraft: DraftState = { status: draftStatus.idle, shiftsAdded: 0, skipped: [] };

function draftReducer(state: DraftState, action: DraftAction): DraftState {
  switch (action.event) {
    case draftActionName.shiftsCleared: {
      const canRetry = state.status === draftStatus.stopped || state.status === draftStatus.failed;
      return canRetry ? { ...state, shiftsAdded: 0, skipped: [], areShiftsCleared: true } : idleDraft;
    }
    case draftActionName.shortfallsRead: {
      const isUnknown = 'spokenUnmet' in state && typeof state.spokenUnmet !== 'number';
      return isUnknown ? { ...state, spokenUnmet: action.spokenUnmet } : state;
    }
    case draftActionName.started: {
      return { status: draftStatus.drafting, shiftsAdded: 0, skipped: action.skipped };
    }
    case draftActionName.stopped: {
      return {
        status: draftStatus.stopped,
        shiftsAdded: state.shiftsAdded,
        skipped: state.skipped,
        canReadShortfalls: action.canReadShortfalls,
        spokenUnmet: action.spokenUnmet,
      };
    }
    case draftEventName.shift: {
      return { status: draftStatus.drafting, shiftsAdded: state.shiftsAdded + 1, skipped: state.skipped };
    }
    case draftEventName.skipped: {
      return {
        status: draftStatus.drafting,
        shiftsAdded: state.shiftsAdded,
        skipped: withSkipped(state.skipped, action.data),
      };
    }
    case draftEventName.done: {
      return {
        status: draftStatus.finished,
        shiftsAdded: state.shiftsAdded,
        skipped: state.skipped,
        canReadShortfalls: action.canReadShortfalls,
        spokenUnmet: action.spokenUnmet,
        ...action.data,
      };
    }
    case draftEventName.stopped_early: {
      return {
        status: draftStatus.stoppedEarly,
        shiftsAdded: state.shiftsAdded,
        skipped: state.skipped,
        canReadShortfalls: action.canReadShortfalls,
        spokenUnmet: action.spokenUnmet,
        ...action.data,
      };
    }
    case draftEventName.error: {
      return {
        status: draftStatus.failed,
        shiftsAdded: state.shiftsAdded,
        skipped: state.skipped,
        code: action.data.code,
        canReadShortfalls: action.canReadShortfalls,
        spokenUnmet: action.spokenUnmet,
      };
    }
  }
}

type StreamDraftArguments = {
  rotaRef: RotaRef;
  request: DraftBody;
  signal: AbortSignal;
  onEvent: (event: ReceivedDraftEvent | DraftEnd) => void;
};

async function streamDraft({ rotaRef, request, signal, onEvent }: StreamDraftArguments) {
  const stream = await apiPostStream(draftPath(rotaRef), request, signal);
  const parser = createEventStreamParser();
  for await (const chunk of stream) {
    const draftEvents = draftEventsFrom(parser.push(chunk));
    for (const draftEvent of draftEvents) {
      onEvent(draftEvent);
      if (isDraftEnd(draftEvent)) {
        return;
      }
    }
  }
  onEvent(failedWith(undefined));
}

export function useDraftWithAi(rotaRef: RotaRef, onEnded?: (state: DraftState) => void) {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(draftReducer, idleDraft);
  const latestState = useRef<DraftState>(idleDraft);
  const inFlight = useRef<AbortController | null>(null);
  const draftsStarted = useRef(0);
  const lastRequest = useRef<DraftBody>({ instructions: null });

  const { venueId, departmentId, weekStart } = rotaRef;
  useEffect(
    () => () => {
      draftsStarted.current += 1;
      if (!inFlight.current) {
        return;
      }
      inFlight.current.abort();
      queueMicrotask(() => refetchOrForgetRota(queryClient, { venueId, departmentId, weekStart }));
    },
    [queryClient, venueId, departmentId, weekStart],
  );

  function send(action: DraftAction) {
    latestState.current = draftReducer(latestState.current, action);
    dispatch(action);
  }

  async function end(draftEnd: DraftEnd) {
    const draftNumber = draftsStarted.current;
    const didRun = didDraftRun(draftEnd);
    inFlight.current = null;
    const isStillSaving = mayStillBeSaving(draftEnd);
    if (!isStillSaving) {
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    }
    refetchDraftAllowance(queryClient, rotaRef);
    if (draftEnd.event === draftEventName.done) {
      recordUsageEvent(usageEventName.draft_finished, rotaRef.venueId);
    }
    send({ ...draftEnd, canReadShortfalls: didRun, spokenUnmet: didRun ? undefined : 0 });
    if (!didRun) {
      tellEnded(draftEnd);
      return;
    }
    let shortfalls = await readShortfalls(queryClient, rotaRef);
    if (isStillSaving) {
      refetchOrForgetRota(queryClient, rotaRef);
    }
    if (isStillSaving && draftNumber === draftsStarted.current) {
      shortfalls ??= await queryClient.query(draftShortfallsQuery(rotaRef)).catch(() => null);
    }
    if (draftNumber !== draftsStarted.current) {
      return;
    }
    send({ event: draftActionName.shortfallsRead, spokenUnmet: shortfalls === null ? null : shortfalls.length });
    tellEnded(draftEnd);
  }

  function tellEnded(draftEnd: DraftEnd) {
    if (draftEnd.event !== draftActionName.stopped) {
      onEnded?.(latestState.current);
    }
  }

  function onEvent(event: ReceivedDraftEvent | DraftEnd) {
    if (isDraftEnd(event)) {
      void end(event);
      return;
    }
    if (event.event === draftEventName.shift) {
      addShiftToRota(queryClient, rotaRef, event.data);
    } else {
      refetchDraftAllowance(queryClient, rotaRef);
    }
    send(event);
  }

  function draft(request: DraftBody) {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    draftsStarted.current += 1;
    lastRequest.current = request;
    recordUsageEvent(usageEventName.draft_started, rotaRef.venueId);
    queryClient.removeQueries({ queryKey: draftShortfallsQuery(rotaRef).queryKey });
    send({ event: draftActionName.started, skipped: request.retry ? latestState.current.skipped : [] });
    streamDraft({ rotaRef, request, signal: controller.signal, onEvent }).catch((error: unknown) => {
      if (controller.signal.aborted) {
        return;
      }
      void end(failedWith(error instanceof ApiError ? error.code : undefined));
    });
  }

  function stop() {
    if (!inFlight.current) {
      return;
    }
    inFlight.current.abort();
    void end({ event: draftActionName.stopped });
  }

  function retry() {
    draft({ ...lastRequest.current, retry: true });
  }

  async function checkShortfalls() {
    const draftNumber = draftsStarted.current;
    const shortfalls = await readShortfalls(queryClient, rotaRef);
    if (shortfalls !== null && draftNumber === draftsStarted.current) {
      send({ event: draftActionName.shortfallsRead, spokenUnmet: shortfalls.length });
    }
  }

  function beforeClearingShifts() {
    const startedThen = draftsStarted.current;
    return (removedCount: number) => {
      const isSameDraft = draftsStarted.current === startedThen;
      if (isSameDraft && removedCount > 0) {
        send({ event: draftActionName.shiftsCleared });
      }
      return isSameDraft;
    };
  }

  return { state, draft, stop, retry, checkShortfalls, beforeClearingShifts };
}

export type DraftWithAiControls = ReturnType<typeof useDraftWithAi>;
