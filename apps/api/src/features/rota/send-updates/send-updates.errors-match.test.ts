import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { sendUpdatesContract, sendUpdatesInFirstDepartmentContract } from './send-updates-contract.js';
import type { sendUpdatesController } from './send-updates-controller.js';

type Contract = typeof sendUpdatesContract;
type Handler = ReturnType<typeof sendUpdatesController>['inDepartment'];
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the send updates contract's errors", () => {
  it('match the codes the send updates handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('match the codes the first-Department send updates handler returns', () => {
    expectTypeOf<
      ErrorsMismatch<
        typeof sendUpdatesInFirstDepartmentContract,
        ReturnType<typeof sendUpdatesController>['inFirstDepartment']
      >
    >().toEqualTypeOf<[]>();
  });

  it('must list a code the handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, HandlerAlsoReturning<'staff_member_email_taken'>>>().toEqualTypeOf<
      ['the handler returns codes the contract does not list: staff_member_email_taken']
    >();
  });

  it('must not list a code the handler never returns', () => {
    expectTypeOf<
      ErrorsMismatch<
        ContractWithErrors<{ not_found: 404; rota_not_published: 409; staff_member_email_taken: 409 }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: staff_member_email_taken']>();
  });
});
