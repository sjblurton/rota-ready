import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { memberRole } from '@rota-ready/shared';
import { answerSchemaFor } from '#src/contracts/endpoint.js';

const OWNERS = z.object({ name: z.string(), phone: z.string() });
const MANAGERS = z.object({ name: z.string() });

describe('when a contract has a schema of its own for a Manager', () => {
  const response = { status: 200, schema: OWNERS, managerSchema: MANAGERS } as const;

  it('answers a Manager with that one', () => {
    expect(answerSchemaFor(response, memberRole.manager)).toBe(MANAGERS);
  });

  it("answers the Owner with the Owner's", () => {
    expect(answerSchemaFor(response, memberRole.owner)).toBe(OWNERS);
  });
});
