import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { addShiftNeedContract } from '#src/routes/shift-needs/add-shift-need/add-shift-need-contract.js';
import type { addShiftNeedController } from '#src/routes/shift-needs/add-shift-need/add-shift-need-controller.js';

type Contract = typeof addShiftNeedContract;
type Handler = ReturnType<typeof addShiftNeedController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the add Shift Need contract's errors", () => {
  it('match the codes the add Shift Need handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('must list a code the handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, HandlerAlsoReturning<'role_limit_reached'>>>().toEqualTypeOf<
      ['the handler returns codes the contract does not list: role_limit_reached']
    >();
  });

  it('must not list a code the handler never returns', () => {
    expectTypeOf<
      ErrorsMismatch<
        ContractWithErrors<{ not_found: 404; not_in_plan: 403; invalid_request: 400; role_limit_reached: 409 }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: role_limit_reached']>();
  });
});
