import {
  draftEventName,
  draftEventSchema,
  type ApiErrorCode,
  type DraftBody,
  type DraftEvent,
  type SkippedShift,
  usageEventName,
} from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useReducer, useRef } from 'react';
import {
  draftPath,
  refetchDraftAllowance,
  refetchRotaAfterShiftsChange,
  refetchOrForgetRota,
  addShiftToRota,
  type RotaRef,
} from '@/features/rota/queries/rota-queries/rota-queries';
import { ApiError, apiPostStream } from '@/lib/api/api';
import { recordUsageEvent } from '@/lib/usage/usage';
import { createEventStreamParser, typedEventsFrom } from '@/lib/event-stream/event-stream';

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
  skipped: SkippedShift[];
  areShiftsCleared?: true;
}

type DraftEventData<Name extends DraftEvent['event']> = Extract<DraftEvent, { event: Name }>['data'];

export type DraftState =
  | ({ status: 'idle' | 'drafting' | 'stopped' } & DraftCounts)
  | ({ status: 'finished' } & DraftCounts & DraftEventData<'done'>)
  | ({ status: 'stoppedEarly' } & DraftCounts & DraftEventData<'stopped_early'>)
  | ({ status: 'failed'; code: ApiErrorCode | undefined } & DraftCounts);

const draftActionName = { started: 'started', stopped: 'stopped', shiftsCleared: 'shiftsCleared' } as const;

type DraftAction =
  | DraftEvent
  | { event: typeof draftActionName.started }
  | { event: typeof draftActionName.stopped }
  | { event: typeof draftActionName.shiftsCleared }
  | { event: 'error'; data: { code: ApiErrorCode | undefined } };

function failedWith(code: ApiErrorCode | undefined): DraftAction {
  return { event: draftEventName.error, data: { code } };
}

const idleDraft: DraftState = { status: draftStatus.idle, shiftsAdded: 0, skipped: [] };

function draftReducer(state: DraftState, action: DraftAction): DraftState {
  switch (action.event) {
    case draftActionName.shiftsCleared: {
      const canRetry = state.status === draftStatus.stopped || state.status === draftStatus.failed;
      return canRetry ? { ...state, shiftsAdded: 0, areShiftsCleared: true } : idleDraft;
    }
    case draftActionName.started: {
      return { status: draftStatus.drafting, shiftsAdded: 0, skipped: [] };
    }
    case draftActionName.stopped: {
      return state.status === draftStatus.drafting
        ? { status: draftStatus.stopped, shiftsAdded: state.shiftsAdded, skipped: state.skipped }
        : state;
    }
    case draftEventName.shift: {
      return { status: draftStatus.drafting, shiftsAdded: state.shiftsAdded + 1, skipped: state.skipped };
    }
    case draftEventName.skipped: {
      return { status: draftStatus.drafting, shiftsAdded: state.shiftsAdded, skipped: [...state.skipped, action.data] };
    }
    case draftEventName.done: {
      return { status: draftStatus.finished, shiftsAdded: state.shiftsAdded, skipped: state.skipped, ...action.data };
    }
    case draftEventName.stopped_early: {
      return {
        status: draftStatus.stoppedEarly,
        shiftsAdded: state.shiftsAdded,
        skipped: state.skipped,
        ...action.data,
      };
    }
    case draftEventName.error: {
      return {
        status: draftStatus.failed,
        shiftsAdded: state.shiftsAdded,
        skipped: state.skipped,
        code: action.data.code,
      };
    }
  }
}

type StreamDraftArguments = {
  rotaRef: RotaRef;
  request: DraftBody;
  signal: AbortSignal;
  onAction: (action: DraftAction) => void;
};

async function streamDraft({ rotaRef, request, signal, onAction }: StreamDraftArguments) {
  const stream = await apiPostStream(draftPath(rotaRef), request, signal);
  const parser = createEventStreamParser();
  for await (const chunk of stream) {
    const draftEvents = typedEventsFrom(draftEventSchema, parser.push(chunk));
    for (const draftEvent of draftEvents) {
      onAction(draftEvent);
      if (draftEvent.event !== draftEventName.shift && draftEvent.event !== draftEventName.skipped) {
        return;
      }
    }
  }
  onAction(failedWith(undefined));
}

function isDraftEnd(action: DraftAction) {
  return (
    action.event === draftEventName.error ||
    action.event === draftEventName.done ||
    action.event === draftEventName.stopped_early
  );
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

  function onAction(action: DraftAction) {
    if (action.event === draftEventName.shift) {
      addShiftToRota(queryClient, rotaRef, action.data);
    }
    if (isDraftEnd(action)) {
      inFlight.current = null;
      refetchRotaAfterShiftsChange(queryClient, rotaRef);
    }
    if (action.event !== draftEventName.shift) {
      refetchDraftAllowance(queryClient, rotaRef);
    }
    if (action.event === draftEventName.done) {
      recordUsageEvent(usageEventName.draft_finished, rotaRef.venueId);
    }
    send(action);
    if (isDraftEnd(action)) {
      onEnded?.(latestState.current);
    }
  }

  function draft(request: DraftBody) {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    draftsStarted.current += 1;
    lastRequest.current = request;
    recordUsageEvent(usageEventName.draft_started, rotaRef.venueId);
    send({ event: draftActionName.started });
    streamDraft({ rotaRef, request, signal: controller.signal, onAction }).catch((error: unknown) => {
      if (controller.signal.aborted) {
        return;
      }
      onAction(failedWith(error instanceof ApiError ? error.code : undefined));
    });
  }

  function stop() {
    if (!inFlight.current) {
      return;
    }
    inFlight.current.abort();
    inFlight.current = null;
    refetchRotaAfterShiftsChange(queryClient, rotaRef);
    refetchDraftAllowance(queryClient, rotaRef);
    send({ event: draftActionName.stopped });
  }

  function retry() {
    draft({ ...lastRequest.current, retry: true });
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

  return { state, draft, stop, retry, beforeClearingShifts };
}

export type DraftWithAiControls = ReturnType<typeof useDraftWithAi>;
