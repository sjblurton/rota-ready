import { apiErrorCode, apiErrorCodeSchema, type ApiErrorCode } from '@rota-ready/shared';
import { accessErrors } from '#src/contracts/checks/access.js';
import type { AnyContract } from './endpoint.js';

function isApiErrorCode(key: string): key is ApiErrorCode {
  return apiErrorCodeSchema.safeParse(key).success;
}

export function listedErrorCodes(declared: AnyContract): ApiErrorCode[] {
  const codes = new Set<ApiErrorCode>(Object.keys(accessErrors[declared.access]).filter(isApiErrorCode));
  if (declared.params) {
    codes.add(apiErrorCode.not_found);
  }
  if (declared.body) {
    codes.add(apiErrorCode.invalid_request);
  }
  for (const code of Object.keys(declared.errors)) {
    if (isApiErrorCode(code)) {
      codes.add(code);
    }
  }
  return [...codes];
}
