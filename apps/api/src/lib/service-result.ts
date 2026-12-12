import type { ApiErrorCode } from '@rota-ready/shared';

export interface Refused<Code extends ApiErrorCode> {
  ok: false;
  code: Code;
}

export function refuse<Code extends ApiErrorCode>(code: Code): Refused<Code> {
  return { ok: false, code };
}

export type Found<Value extends object> = { ok: true } & Value;

export function found<Value extends object>(value: Value): Found<Value> {
  return { ok: true, ...value };
}
