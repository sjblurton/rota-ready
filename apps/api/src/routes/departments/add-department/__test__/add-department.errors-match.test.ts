import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { addDepartmentContract } from '#src/routes/departments/add-department/add-department-contract.js';
import type { addDepartmentController } from '#src/routes/departments/add-department/add-department-controller.js';

type Contract = typeof addDepartmentContract;
type Handler = ReturnType<typeof addDepartmentController>;
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the add Department contract's errors", () => {
  it('match the codes the add Department handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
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
          department_name_taken: 409;
          department_limit_reached: 409;
          staff_member_email_taken: 409;
        }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: staff_member_email_taken']>();
  });
});
