import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { addSpecialDayContract } from '#src/routes/special-days/add-special-day/add-special-day-contract.js';
import type { addSpecialDayController } from '#src/routes/special-days/add-special-day/add-special-day-controller.js';

type Contract = typeof addSpecialDayContract;
type Handler = ReturnType<typeof addSpecialDayController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the add Special Day contract's errors", () => {
  it('match the codes the add Special Day handler returns', () => {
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
        ContractWithErrors<{
          not_found: 404;
          special_day_taken: 409;
          special_day_past: 409;
          special_day_not_bank_holiday: 409;
          role_limit_reached: 409;
        }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: role_limit_reached']>();
  });
});
