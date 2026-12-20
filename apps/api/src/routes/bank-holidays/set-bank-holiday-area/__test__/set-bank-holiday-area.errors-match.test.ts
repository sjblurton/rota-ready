import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { setBankHolidayAreaContract } from '#src/routes/bank-holidays/set-bank-holiday-area/set-bank-holiday-area-contract.js';
import type { setBankHolidayAreaController } from '#src/routes/bank-holidays/set-bank-holiday-area/set-bank-holiday-area-controller.js';

type Contract = typeof setBankHolidayAreaContract;
type Handler = ReturnType<typeof setBankHolidayAreaController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the set Bank Holiday area contract's errors", () => {
  it('match the codes the set Bank Holiday area handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('must list a code the handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, HandlerAlsoReturning<'not_found'>>>().toEqualTypeOf<
      ['the handler returns codes the contract does not list: not_found']
    >();
  });

  it('must not list a code the handler never returns', () => {
    expectTypeOf<ErrorsMismatch<ContractWithErrors<{ not_found: 404 }>, Handler>>().toEqualTypeOf<
      ['the contract lists codes the handler never returns: not_found']
    >();
  });
});
