import { describe, expectTypeOf, it } from 'vitest';
import type { ErrorsMismatch } from '#src/contracts/endpoint.js';
import type { deleteShiftContract } from './delete-shift-contract.js';
import type { deleteShiftController } from './delete-shift-controller.js';

type Contract = typeof deleteShiftContract;
type Handler = ReturnType<typeof deleteShiftController>['inDepartment'];

describe("the delete Shift contract's errors", () => {
  it('match the codes the delete Shift handler returns', () => {
    expectTypeOf<ErrorsMismatch<Contract, Handler>>().toEqualTypeOf<[]>();
  });
});
