import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { setOpeningHoursContract } from '#src/routes/opening-hours/set-opening-hours/set-opening-hours-contract.js';
import type { setOpeningHoursController } from '#src/routes/opening-hours/set-opening-hours/set-opening-hours-controller.js';

type Contract = typeof setOpeningHoursContract;
type Handler = ReturnType<typeof setOpeningHoursController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the set Opening Hours contract's errors", () => {
  it('match the codes the set Opening Hours handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('must list a code the handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, HandlerAlsoReturning<'department_is_last'>>>().toEqualTypeOf<
      ['the handler returns codes the contract does not list: department_is_last']
    >();
  });

  it('must not list a code the handler never returns', () => {
    expectTypeOf<
      ErrorsMismatch<
        ContractWithErrors<{ not_found: 404; not_in_plan: 403; invalid_request: 400; department_is_last: 409 }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: department_is_last']>();
  });
});
