import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { getRotaStatusesContract } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-contract.js';
import type { getRotaStatusesController } from '#src/routes/rota/get-rota-statuses/get-rota-statuses-controller.js';

type Contract = typeof getRotaStatusesContract;
type Handler = ReturnType<typeof getRotaStatusesController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the get Rota statuses contract's errors", () => {
  it('match the codes the get Rota statuses handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('must list a code the handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, HandlerAlsoReturning<'staff_member_email_taken'>>>().toEqualTypeOf<
      ['the handler returns codes the contract does not list: staff_member_email_taken']
    >();
  });

  it('must not list a code the handler never returns', () => {
    expectTypeOf<ErrorsMismatch<ContractWithErrors<{ staff_member_email_taken: 409 }>, Handler>>().toEqualTypeOf<
      ['the contract lists codes the handler never returns: staff_member_email_taken']
    >();
  });
});
