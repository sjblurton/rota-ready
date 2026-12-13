import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { removeRowContract, removeRowInFirstDepartmentContract } from './remove-row-contract.js';
import type { removeRowController } from './remove-row-controller.js';

type Contract = typeof removeRowContract;
type Handler = ReturnType<typeof removeRowController>['inDepartment'];
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the remove row contract's errors", () => {
  it('match the codes the remove row handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('match the codes the first-Department remove row handler returns', () => {
    expectTypeOf<
      ErrorsMismatch<
        typeof removeRowInFirstDepartmentContract,
        ReturnType<typeof removeRowController>['inFirstDepartment']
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
          rota_week_ended: 409;
          rota_row_shift_started: 409;
          staff_member_email_taken: 409;
        }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: staff_member_email_taken']>();
  });
});
