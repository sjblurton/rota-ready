import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { addStaffMemberContract } from '#src/routes/staff-members/add-staff-member/add-staff-member-contract.js';
import type { addStaffMemberController } from '#src/routes/staff-members/add-staff-member/add-staff-member-controller.js';

type Contract = typeof addStaffMemberContract;
type Handler = ReturnType<typeof addStaffMemberController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the add Staff Member contract's errors", () => {
  it('match the codes the add Staff Member handler returns', () => {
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
          staff_member_email_taken: 409;
          staff_member_limit_reached: 409;
          role_limit_reached: 409;
        }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: role_limit_reached']>();
  });
});
