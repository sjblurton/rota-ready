import { describe, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import type { AnyContract, contract, Replied } from '#src/contracts/endpoint.js';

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

type Declaring<Response extends AnyContract['response']> = {
  method: 'get';
  path: '/api/example';
  access: 'public';
  summary: string;
  errors: { not_found: 404 };
  response: Response;
};
type Accepted<Declared extends AnyContract> = Parameters<typeof contract<Declared>>[0];

describe('what a contract may declare', () => {
  describe('when it answers with no content', () => {
    it('is accepted on its own', () => {
      type Declared = Declaring<{ status: 204 }>;
      expectTypeOf<Declared>().toExtend<Accepted<Declared>>();
    });

    it('is refused with a schema as well', () => {
      type Declared = Declaring<{ status: 204; schema: z.ZodType }>;
      expectTypeOf<Declared>().not.toExtend<Accepted<Declared>>();
    });
  });
});
