import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { checkOperatorContract } from '#src/routes/operator/check-operator/check-operator-contract.js';
import type { checkOperatorController } from '#src/routes/operator/check-operator/check-operator-controller.js';

type Contract = typeof checkOperatorContract;
type Handler = ReturnType<typeof checkOperatorController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the check Operator contract's errors", () => {
  it('match the codes the check Operator handler returns', () => {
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
