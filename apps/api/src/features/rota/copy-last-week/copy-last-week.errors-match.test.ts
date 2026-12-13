import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { copyLastWeekContract, copyLastWeekInFirstDepartmentContract } from './copy-last-week-contract.js';
import type { copyLastWeekController } from './copy-last-week-controller.js';

type Contract = typeof copyLastWeekContract;
type Handler = ReturnType<typeof copyLastWeekController>['inDepartment'];
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the copy last week contract's errors", () => {
  it('match the codes the copy last week handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('match the codes the first-Department copy last week handler returns', () => {
    expectTypeOf<
      ErrorsMismatch<
        typeof copyLastWeekInFirstDepartmentContract,
        ReturnType<typeof copyLastWeekController>['inFirstDepartment']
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
        ContractWithErrors<{
          not_found: 404;
          rota_already_published: 409;
          rota_has_shifts: 409;
          staff_member_email_taken: 409;
        }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: staff_member_email_taken']>();
  });
});
