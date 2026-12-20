import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { checkHealthContract } from '#src/routes/health/check-health/check-health-contract.js';
import type { checkHealthController } from '#src/routes/health/check-health/check-health-controller.js';

type Contract = typeof checkHealthContract;
type Handler = ReturnType<typeof checkHealthController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the check health contract's errors", () => {
  it('match the codes the check health handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('must list a code the handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, HandlerAlsoReturning<'internal_error'>>>().toEqualTypeOf<
      ['the handler returns codes the contract does not list: internal_error']
    >();
  });

  it('must not list a code the handler never returns', () => {
    expectTypeOf<ErrorsMismatch<ContractWithErrors<{ internal_error: 500 }>, Handler>>().toEqualTypeOf<
      ['the contract lists codes the handler never returns: internal_error']
    >();
  });
});
