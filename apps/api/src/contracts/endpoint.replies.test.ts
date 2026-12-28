import { describe, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import type { AnyContract, Replied } from '#src/contracts/endpoint.js';

type ReplyTo<Response extends AnyContract['response']> = Replied<
  Omit<AnyContract, 'response'> & { readonly response: Response }
>;

describe('what a handler may reply', () => {
  describe('when the contract answers with JSON', () => {
    type Reply = ReplyTo<{ status: 200; schema: z.ZodType<unknown, { name: string }> }>;

    it('refuses a body the schema does not describe', () => {
      expectTypeOf<{ ok: true; body: { name: number } }>().not.toExtend<Reply>();
    });

    it('refuses a reply with no body', () => {
      expectTypeOf<{ ok: true }>().not.toExtend<Reply>();
    });
  });

  describe('when the contract answers with text', () => {
    it('refuses a body that is not a string', () => {
      type Reply = ReplyTo<{ status: 200; contentType: 'image/svg+xml' }>;
      expectTypeOf<{ ok: true; body: number }>().not.toExtend<Reply>();
    });
  });

  describe('when the contract answers with events', () => {
    it('refuses a reply with no event stream', () => {
      type Reply = ReplyTo<{ status: 200; events: z.ZodType<{ event: string; data: unknown }> }>;
      expectTypeOf<{ ok: true }>().not.toExtend<Reply>();
    });
  });
});
