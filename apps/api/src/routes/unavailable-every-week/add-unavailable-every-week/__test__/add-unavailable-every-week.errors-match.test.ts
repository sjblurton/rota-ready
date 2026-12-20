import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { addUnavailableEveryWeekContract } from '#src/routes/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-contract.js';
import type { addUnavailableEveryWeekController } from '#src/routes/unavailable-every-week/add-unavailable-every-week/add-unavailable-every-week-controller.js';

type Contract = typeof addUnavailableEveryWeekContract;
type Handler = ReturnType<typeof addUnavailableEveryWeekController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the add Unavailable Every Week contract's errors", () => {
  it('match the codes the add Unavailable Every Week handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('must list a code the handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, HandlerAlsoReturning<'shift_started'>>>().toEqualTypeOf<
      ['the handler returns codes the contract does not list: shift_started']
    >();
  });

  it('must not list a code the handler never returns', () => {
    expectTypeOf<ErrorsMismatch<ContractWithErrors<{ not_found: 404; shift_started: 409 }>, Handler>>().toEqualTypeOf<
      ['the contract lists codes the handler never returns: shift_started']
    >();
  });
});
