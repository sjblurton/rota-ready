import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { addUnavailableDateContract } from '#src/routes/unavailable-dates/add-unavailable-date/add-unavailable-date-contract.js';
import type { addUnavailableDateController } from '#src/routes/unavailable-dates/add-unavailable-date/add-unavailable-date-controller.js';

type Contract = typeof addUnavailableDateContract;
type Handler = ReturnType<typeof addUnavailableDateController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the add Unavailable Date contract's errors", () => {
  it('match the codes the add Unavailable Date handler returns', () => {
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
