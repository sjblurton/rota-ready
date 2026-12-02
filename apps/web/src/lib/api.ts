import {
  apiErrorCode,
  apiErrorResponseSchema,
  type ApiErrorCode,
  type ApiErrorResponse,
  type OtherDepartmentShift,
} from '@rota-ready/shared';
import type { z } from 'zod';
import { accessToken, supabase } from './supabase';

const apiBaseUrl: string = import.meta.env.VITE_API_URL ?? '';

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

async function apiFetch(method: Method, path: string, body?: unknown, signal?: AbortSignal) {
  const token = await accessToken();
  const headers: Record<string, string> = {};
  if (token) headers.authorization = `Bearer ${token}`;
  const init: RequestInit = { method, headers, ...(signal && { signal }) };
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const response = await fetch(`${apiBaseUrl}${path}`, init);
  if (!response.ok) {
    const body = await errorBodyOf(response);
    if (body?.code === apiErrorCode.unauthorized) return endSessionAndReloadAtLogin();
    throw new ApiError(response.status, body?.code, body?.otherDepartmentShift);
  }
  return response;
}

async function apiRequest<Schema extends z.ZodType>(
  method: Method,
  path: string,
  schema: Schema,
  body?: unknown,
): Promise<z.infer<Schema>> {
  const response = await apiFetch(method, path, body);
  return schema.parse(response.status === 204 ? undefined : await response.json());
}

export async function apiPostStream(path: string, body: unknown, signal: AbortSignal) {
  const response = await apiFetch('POST', path, body, signal);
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
