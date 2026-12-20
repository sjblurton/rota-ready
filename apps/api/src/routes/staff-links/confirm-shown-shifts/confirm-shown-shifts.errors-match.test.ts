import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { confirmShownShiftsContract } from './confirm-shown-shifts-contract.js';
import type { confirmShownShiftsController } from './confirm-shown-shifts-controller.js';

describe("the confirm shown Shifts contract's errors", () => {
  it('match the codes the confirm shown Shifts handler returns', () => {
    expectTypeOf<
      ErrorsMismatch<typeof confirmShownShiftsContract, ReturnType<typeof confirmShownShiftsController>>
    >().toEqualTypeOf<[]>();
  });
});
