import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { addShiftContract, addShiftInFirstDepartmentContract } from './add-shift-contract.js';
import type { addShiftController } from './add-shift-controller.js';

type Contract = typeof addShiftContract;
type Handler = ReturnType<typeof addShiftController>['inDepartment'];
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the add Shift contract's errors", () => {
  it('match the codes the add Shift handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });

  it('match the codes the first-Department add Shift handler returns', () => {
    expectTypeOf<
      ErrorsMismatch<
        typeof addShiftInFirstDepartmentContract,
        ReturnType<typeof addShiftController>['inFirstDepartment']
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
          invalid_request: 400;
          shift_overlaps: 409;
          shift_overlaps_other_department: 409;
          shift_no_close: 409;
          staff_member_email_taken: 409;
        }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: staff_member_email_taken']>();
  });
});
