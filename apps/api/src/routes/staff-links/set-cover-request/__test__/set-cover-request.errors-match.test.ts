import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { setCoverRequestContract } from '#src/routes/staff-links/set-cover-request/set-cover-request-contract.js';
import type { setCoverRequestController } from '#src/routes/staff-links/set-cover-request/set-cover-request-controller.js';

describe("the set Cover Request contract's errors", () => {
  it('match the codes the set Cover Request handler returns', () => {
    expectTypeOf<
      ErrorsMismatch<typeof setCoverRequestContract, ReturnType<typeof setCoverRequestController>>
    >().toEqualTypeOf<[]>();
  });
});
