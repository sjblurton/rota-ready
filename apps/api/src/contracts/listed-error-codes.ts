import { apiErrorCode, type ApiErrorCode } from '@rota-ready/shared';
import { accessErrors } from './access.js';
import type { AnyContract } from './endpoint.js';

export function listedErrorCodes(declared: AnyContract): ApiErrorCode[] {
  const codes = new Set<ApiErrorCode>(Object.keys(accessErrors[declared.access]) as ApiErrorCode[]);
  if (declared.params) codes.add(apiErrorCode.not_found);
  if (declared.body) codes.add(apiErrorCode.invalid_request);
  for (const code of Object.keys(declared.errors) as ApiErrorCode[]) codes.add(code);
  return [...codes];
}
