import {
  apiErrorCode,
  apiErrorResponseSchema,
  type ApiErrorCode,
  type ApiErrorResponse,
  type OtherDepartmentShift,
} from '@rota-ready/shared';
import type { z } from 'zod';
import { apiBaseUrl } from '@/lib/api-base-url/api-base-url';
import {
  API_GIVE_UP_AFTER_MS,
  apiOutage,
  type ApiOutage,
  noteApiAnswered,
  noteApiCalled,
  outageBehindServerError,
  reportApiOutage,
  unreachableOutage,
  whileTrackingSlowRequest,
} from '@/lib/api-status/api-status';
import {
  reportApiNetworkFailure,
  reportApiResponseMismatch,
  reportApiServerError,
  type ApiCall,
} from '@/lib/error-reporting/error-reporting';
import { accessToken, supabase } from '@/lib/supabase/supabase';

const GATEWAY_FAILURES = new Set([502, 503, 504]);

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode | undefined;
  readonly otherDepartmentShift: OtherDepartmentShift | undefined;

  constructor(status: number, code: ApiErrorCode | undefined, otherDepartmentShift?: OtherDepartmentShift) {
    super(`API request failed with ${status}${code ? ` (${code})` : ''}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.otherDepartmentShift = otherDepartmentShift;
  }
}

class ApiDownError extends Error {
  readonly wasOfflineBeforeSending: boolean;

  constructor(wasOfflineBeforeSending = false) {
    super('The API is down');
    this.name = 'ApiDownError';
    this.wasOfflineBeforeSending = wasOfflineBeforeSending;
  }
}

class ApiResponseError extends Error {
  constructor({ method, path }: ApiCall, cause: unknown) {
    super(`${method} ${path} answered with an unexpected shape`, { cause });
    this.name = 'ApiResponseError';
  }
}

export function isReportedApiFailure(error: unknown) {
  return error instanceof ApiError || error instanceof ApiDownError || error instanceof ApiResponseError;
}

export function isApiDown(error: unknown) {
  return error instanceof ApiDownError;
}

export function wasNotSentBecauseOffline(error: unknown) {
  return error instanceof ApiDownError && error.wasOfflineBeforeSending;
}

export function asFailureAfterEarlierRequest(error: unknown) {
  if (wasNotSentBecauseOffline(error)) {
    return new ApiDownError(false);
  }
  return error;
}

export function retryUnlessNotFound(failures: number, error: unknown) {
  return failures < 3 && !hasErrorCode(error, apiErrorCode.not_found);
}

export function hasErrorCode(error: unknown, code: ApiErrorCode) {
  return error instanceof ApiError && error.code === code;
}

async function errorBodyOf(response: Response): Promise<ApiErrorResponse | undefined> {
  const body: unknown = await response.json().catch(() => undefined);
  const parsed = apiErrorResponseSchema.safeParse(body);
  return parsed.success ? parsed.data : undefined;
}

async function endSessionAndReloadAtLogin(): Promise<never> {
  await supabase.auth.signOut({ scope: 'local' });
  location.assign('/login?sessionEnded=true');
  const untilThePageUnloads = new Promise<never>(() => {});
  return untilThePageUnloads;
}

type Method = 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE';

const gaveUpWaiting = new DOMException('Gave up waiting for the API', 'TimeoutError');

function cancelledByCaller(signal: AbortSignal) {
  return signal.aborted && signal.reason !== gaveUpWaiting;
}

function outageFound(outage: ApiOutage, wasOfflineBeforeSending = false): never {
  reportApiOutage(outage);
  throw new ApiDownError(wasOfflineBeforeSending);
}

async function failureOf(response: Response, method: Method, path: string) {
  if (response.status >= 500) {
    reportApiServerError({ method, path }, response.status);
  }
  const body = await errorBodyOf(response);
  if (body?.code === apiErrorCode.unauthorized) {
    return endSessionAndReloadAtLogin();
  }
  if (!body && GATEWAY_FAILURES.has(response.status)) {
    return outageFound(apiOutage.unreachable);
  }
  const outage = response.status === 500 ? await outageBehindServerError() : undefined;
  if (outage) {
    return outageFound(outage);
  }
  throw new ApiError(response.status, body?.code, body?.otherDepartmentShift);
}

type ApiFetchArguments = {
  method: Method;
  path: string;
  signal: AbortSignal;
  body?: unknown;
};

function rejectedOnAbort(signal: AbortSignal) {
  return new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Abandoned before sending')), { once: true });
  });
}

async function tokenBeforeGivingUp({ method, path, signal }: ApiFetchArguments) {
  return Promise.race([accessToken(), rejectedOnAbort(signal)]).catch((error: unknown) => {
    if (signal.reason !== gaveUpWaiting) {
      signal.throwIfAborted();
      throw error;
    }
    reportApiNetworkFailure({ method, path });
    return outageFound(unreachableOutage(), !navigator.onLine);
  });
}

async function apiFetch(request: ApiFetchArguments) {
  const { method, path, signal, body } = request;
  const token = await tokenBeforeGivingUp(request);
  const headers: Record<string, string> = {};
  if (token) {
    headers.authorization = `Bearer ${token}`;
  }
  const init: RequestInit = { method, headers, signal };
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  noteApiCalled();
  const wasOfflineBeforeSending = !navigator.onLine;
  const response = await fetch(`${apiBaseUrl}${path}`, init).catch((error: unknown) => {
    if (cancelledByCaller(signal)) {
      throw error;
    }
    reportApiNetworkFailure({ method, path });
    return outageFound(unreachableOutage(), wasOfflineBeforeSending);
  });
  if (!response.ok) {
    return failureOf(response, method, path);
  }
  noteApiAnswered();
  return response;
}

async function answerOf(response: Response, signal: AbortSignal): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }
  return response.json().catch((error: unknown) => {
    if (!signal.aborted) {
      throw error;
    }
    return outageFound(unreachableOutage());
  });
}

type ApiRequestArguments<Schema extends z.ZodType> = {
  method: Method;
  path: string;
  schema: Schema;
  body?: unknown;
};

async function apiRequest<Schema extends z.ZodType>({
  method,
  path,
  schema,
  body,
}: ApiRequestArguments<Schema>): Promise<z.infer<Schema>> {
  const controller = new AbortController();
  const stopWaiting = givingUp(controller);
  const { signal } = controller;
  const answer = apiFetch({ method, path, signal, body }).then((response) => answerOf(response, signal));
  const answered = await whileTrackingSlowRequest(answer).finally(stopWaiting);
  const parsed = schema.safeParse(answered);
  if (!parsed.success) {
    reportApiResponseMismatch({ method, path });
    throw new ApiResponseError({ method, path }, parsed.error);
  }
  return parsed.data;
}

function givingUp(controller: AbortController) {
  const timer = setTimeout(() => controller.abort(gaveUpWaiting), API_GIVE_UP_AFTER_MS);
  return () => clearTimeout(timer);
}

function forwardAbort(from: AbortSignal, to: AbortController) {
  const forward = () => to.abort(from.reason);
  if (from.aborted) {
    forward();
  }
  from.addEventListener('abort', forward);
  return () => from.removeEventListener('abort', forward);
}

async function* readToTheEnd(reader: ReadableStreamDefaultReader<string>) {
  let read = await reader.read();
  while (!read.done) {
    yield read.value;
    read = await reader.read();
  }
}

async function* chunksOf(stream: ReadableStream<string>, whenDone: () => void) {
  const reader = stream.getReader();
  try {
    yield* readToTheEnd(reader);
  } finally {
    whenDone();
    await reader.cancel().catch(() => undefined);
  }
}

export async function apiPostStream(path: string, body: unknown, signal: AbortSignal) {
  const controller = new AbortController();
  const stopForwarding = forwardAbort(signal, controller);
  const stopWaiting = givingUp(controller);
  const request = apiFetch({ method: 'POST', path, signal: controller.signal, body });
  const response = await whileTrackingSlowRequest(request)
    .catch((error: unknown) => {
      stopForwarding();
      throw error;
    })
    .finally(stopWaiting);
  if (!response.body) {
    stopForwarding();
    throw new ApiError(response.status, undefined);
  }
  return chunksOf(response.body.pipeThrough(new TextDecoderStream()), stopForwarding);
}

export function apiGet<Schema extends z.ZodType>(path: string, schema: Schema) {
  return apiRequest({ method: 'GET', path, schema });
}

export function apiPut<Schema extends z.ZodType>(path: string, body: unknown, schema: Schema) {
  return apiRequest({ method: 'PUT', path, schema, body });
}

export function apiPost<Schema extends z.ZodType>(path: string, body: unknown, schema: Schema) {
  return apiRequest({ method: 'POST', path, schema, body });
}

export function apiPatch<Schema extends z.ZodType>(path: string, body: unknown, schema: Schema) {
  return apiRequest({ method: 'PATCH', path, schema, body });
}

export function apiDelete<Schema extends z.ZodType>(path: string, schema: Schema, body?: unknown) {
  return apiRequest({ method: 'DELETE', path, schema, body });
}
