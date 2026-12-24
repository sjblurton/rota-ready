import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { setCoverRequestContract } from '#src/routes/staff-links/set-cover-request/set-cover-request-contract.js';
import type { setCoverRequestController } from '#src/routes/staff-links/set-cover-request/set-cover-request-controller.js';

type Contract = typeof setCoverRequestContract;
type Handler = ReturnType<typeof setCoverRequestController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the set Cover Request contract's errors", () => {
  it('match the codes the set Cover Request handler returns', () => {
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
        ContractWithErrors<{ not_found: 404; shift_started: 409; shift_changed: 409; role_limit_reached: 409 }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: role_limit_reached']>();
  });
});
