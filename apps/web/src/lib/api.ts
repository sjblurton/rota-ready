import {
  apiErrorCode,
  apiErrorResponseSchema,
  type ApiErrorCode,
  type ApiErrorResponse,
  type OtherDepartmentShift,
} from '@rota-ready/shared';
import type { z } from 'zod';
import { apiBaseUrl } from './api-base-url';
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
} from './api-status';
import { accessToken, supabase } from './supabase';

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

export class ApiDownError extends Error {
  constructor() {
    super('The API is down');
    this.name = 'ApiDownError';
  }
}

export function isApiDown(error: unknown) {
  return error instanceof ApiDownError;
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
  window.location.assign('/login?sessionEnded=true');
  const untilThePageUnloads = new Promise<never>(() => {});
  return untilThePageUnloads;
}

type Method = 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE';

type FetchLimit = { timeout: number } | { signal: AbortSignal };
type Waiting = 'timed' | { signal: AbortSignal };

function fetchWithin(url: string, init: RequestInit, limit: FetchLimit) {
  if ('signal' in limit) {
    return fetch(url, { ...init, signal: limit.signal }).catch((error: unknown) => {
      if (limit.signal.aborted) throw error;
      return outageFound(unreachableOutage());
    });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), limit.timeout);
  return fetch(url, { ...init, signal: controller.signal })
    .catch(() => outageFound(unreachableOutage()))
    .finally(() => clearTimeout(timer));
}

function outageFound(outage: ApiOutage): never {
  reportApiOutage(outage);
  throw new ApiDownError();
}

async function failureOf(response: Response) {
  const body = await errorBodyOf(response);
  if (body?.code === apiErrorCode.unauthorized) return endSessionAndReloadAtLogin();
  if (GATEWAY_FAILURES.has(response.status) && !body) return outageFound(apiOutage.unreachable);
  const outage = response.status === 500 ? await outageBehindServerError() : undefined;
  if (outage) return outageFound(outage);
  throw new ApiError(response.status, body?.code, body?.otherDepartmentShift);
}

async function apiFetch(method: Method, path: string, waiting: Waiting, body?: unknown) {
  const token = await accessToken();
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const init: RequestInit = { method, headers };
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  noteApiCalled();
  const limit: FetchLimit = waiting === 'timed' ? { timeout: API_GIVE_UP_AFTER_MS } : waiting;
  const request = fetchWithin(`${apiBaseUrl}${path}`, init, limit);
  const response = await whileTrackingSlowRequest(request);
  if (!response.ok) return failureOf(response);
  noteApiAnswered();
  return response;
}

async function apiRequest<Schema extends z.ZodType>(
  method: Method,
  path: string,
  schema: Schema,
  body?: unknown,
): Promise<z.infer<Schema>> {
  const response = await apiFetch(method, path, 'timed', body);
  return schema.parse(response.status === 204 ? undefined : await response.json());
}

export async function apiPostStream(path: string, body: unknown, signal: AbortSignal) {
  const response = await apiFetch('POST', path, { signal }, body);
  if (!response.body) throw new ApiError(response.status, undefined);
  return response.body.pipeThrough(new TextDecoderStream());
}

export function apiGet<Schema extends z.ZodType>(path: string, schema: Schema) {
  return apiRequest('GET', path, schema);
}

export function apiPut<Schema extends z.ZodType>(path: string, body: unknown, schema: Schema) {
  return apiRequest('PUT', path, schema, body);
}

export function apiPost<Schema extends z.ZodType>(path: string, body: unknown, schema: Schema) {
  return apiRequest('POST', path, schema, body);
}

export function apiPatch<Schema extends z.ZodType>(path: string, body: unknown, schema: Schema) {
  return apiRequest('PATCH', path, schema, body);
}

export function apiDelete<Schema extends z.ZodType>(path: string, schema: Schema) {
  return apiRequest('DELETE', path, schema);
}
