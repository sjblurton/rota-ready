import { draftEventName, draftEventSchema, type ApiErrorCode, type DraftEvent, type DraftRequest, type DraftShortfall } from '@rota-ready/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useReducer, useRef } from 'react';
import {
  addShiftToRota,
  draftPath,
  refetchDraftInstructions,
  refetchRota,
  removeDraftedShiftsFromRota,
  type RotaRef,
} from '@/features/rota/rota-queries';
import { ApiError, apiPostStream } from '@/lib/api';
import { createEventStreamParser, typedEventsFrom } from '@/lib/event-stream';

export const draftStatus = {
  idle: 'idle',
  drafting: 'drafting',
  finished: 'finished',
  stopped: 'stopped',
  failed: 'failed',
} as const;

export type DraftState =
  | { status: 'idle' | 'drafting' | 'stopped'; shiftsAdded: number }
  | { status: 'finished'; shiftsAdded: number; shortfalls: DraftShortfall[] }
  | { status: 'failed'; shiftsAdded: number; code: ApiErrorCode | undefined };

const draftActionName = { started: 'started', stopped: 'stopped' } as const;

type DraftAction =
  | DraftEvent
  | { event: typeof draftActionName.started }
  | { event: typeof draftActionName.stopped }
  | { event: 'error'; data: { code: ApiErrorCode | undefined } };

function failedWith(code: ApiErrorCode | undefined): DraftAction {
  return { event: draftEventName.error, data: { code } };
}

function draftReducer(state: DraftState, action: DraftAction): DraftState {
  switch (action.event) {
    case draftActionName.started:
      return { status: draftStatus.drafting, shiftsAdded: 0 };
    case draftActionName.stopped:
      return state.status === draftStatus.drafting ? { status: draftStatus.stopped, shiftsAdded: state.shiftsAdded } : state;
    case draftEventName.shift:
      return { status: draftStatus.drafting, shiftsAdded: state.shiftsAdded + 1 };
    case draftEventName.done:
      return { status: draftStatus.finished, shiftsAdded: state.shiftsAdded, shortfalls: action.data.shortfalls };
    case draftEventName.error:
      return { status: draftStatus.failed, shiftsAdded: state.shiftsAdded, code: action.data.code };
  }
}

async function streamDraft(
  rotaRef: RotaRef,
  request: DraftRequest,
  signal: AbortSignal,
  onAction: (action: DraftAction) => void,
) {
  const stream = await apiPostStream(draftPath(rotaRef), request, signal);
  const parser = createEventStreamParser();
  for await (const chunk of stream) {
    for (const draftEvent of typedEventsFrom(draftEventSchema, parser.push(chunk))) {
      onAction(draftEvent);
      if (draftEvent.event !== draftEventName.shift) return;
    }
  }
  onAction(failedWith(undefined));
}

export function useDraftWithAi(rotaRef: RotaRef) {
  const queryClient = useQueryClient();
  const [state, dispatch] = useReducer(draftReducer, { status: draftStatus.idle, shiftsAdded: 0 });
  const inFlight = useRef<AbortController | null>(null);
  const lastRequest = useRef<DraftRequest>({ instructions: null, revise: false });

  useEffect(() => () => inFlight.current?.abort(), []);

  function onAction(action: DraftAction) {
    if (action.event === draftEventName.shift) addShiftToRota(queryClient, rotaRef, action.data);
    if (action.event === draftEventName.error) refetchRota(queryClient, rotaRef);
    dispatch(action);
  }

  function draft(request: DraftRequest) {
    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;
    lastRequest.current = request;
    dispatch({ event: draftActionName.started });
    if (request.revise) removeDraftedShiftsFromRota(queryClient, rotaRef);
    streamDraft(rotaRef, request, controller.signal, onAction)
      .finally(() => refetchDraftInstructions(queryClient, rotaRef))
      .catch((error: unknown) => {
      if (controller.signal.aborted) return;
      onAction(failedWith(error instanceof ApiError ? error.code : undefined));
    });
  }

  function stop() {
    if (!inFlight.current) return;
    inFlight.current.abort();
    inFlight.current = null;
    refetchRota(queryClient, rotaRef);
    dispatch({ event: draftActionName.stopped });
  }

  function retry() {
    draft({ ...lastRequest.current, revise: false });
  }

  return { state, draft, stop, retry };
}
