import type { ApiErrorCode } from '@rota-ready/shared';
import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { Refused } from '#src/lib/service-result.js';
import type { draftContract } from '#src/routes/rota/draft/draft-contract.js';
import type { draftController } from '#src/routes/rota/draft/draft-controller.js';

type Contract = typeof draftContract;
type Handler = ReturnType<typeof draftController>['inDepartment'];
type HandlerAlsoReturning<Code extends ApiErrorCode> = (
  ...input: Parameters<Handler>
) => Promise<Awaited<ReturnType<Handler>> | Refused<Code>>;
type ContractWithErrors<Errors> = Omit<Contract, 'errors'> & { readonly errors: Errors };

describe("the draft contract's errors", () => {
  it('match the codes the draft handler returns', () => {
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
          draft_unavailable: 503;
          rota_already_published: 409;
          shift_started: 409;
          draft_needs_cover: 409;
          draft_in_progress: 409;
          draft_rate_limited: 429;
          staff_member_email_taken: 409;
        }>,
        Handler
      >
    >().toEqualTypeOf<['the contract lists codes the handler never returns: staff_member_email_taken']>();
  });
});
