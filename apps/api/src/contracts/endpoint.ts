import { apiErrorCode, type ApiErrorCode, type ApiErrorResponse } from '@rota-ready/shared';
import { Router, type Request, type Response } from 'express';
import type { z } from 'zod';
import { sendError, type ErrorStatuses } from '#src/lib/http-errors.js';
import type { Refused } from '#src/lib/service-result.js';
import type { Access, AccessContext, AccessGuards } from './access.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

type ContractResponse = { readonly status: 200 | 201; readonly schema: z.ZodType } | { readonly status: 204 };

export interface AnyContract {
  readonly method: Method;
  readonly path: string;
  readonly access: Access;
  readonly summary: string;
  readonly description?: string;
  readonly params?: z.ZodType<Record<string, unknown>, Record<string, string>>;
  readonly body?: z.ZodType;
  readonly response: ContractResponse;
  readonly errors: Readonly<Partial<Record<ApiErrorCode, number>>>;
}

type PathParam<Path extends string> = Path extends `${string}{${infer Param}}${infer Rest}`
  ? Param | PathParam<Rest>
  : never;

type ParamsMatchingPath<Path extends string> = [PathParam<Path>] extends [never]
  ? { readonly params?: never }
  : { readonly params: z.ZodType<unknown, { [P in PathParam<Path>]: string }> };

type StatusesFromTable<C extends AnyContract> = { readonly errors: ErrorStatuses<keyof C['errors'] & ApiErrorCode> };

export function contract<const C extends AnyContract>(
  declared: C & ParamsMatchingPath<C['path']> & StatusesFromTable<C>,
): C {
  return declared;
}

type Parsed<Schema> = Schema extends z.ZodType ? z.output<Schema> : undefined;

type EndpointInput<C extends AnyContract> = {
  params: Parsed<C['params']>;
  body: Parsed<C['body']>;
} & AccessContext<C['access']>;

type Replied<C extends AnyContract> = C['response'] extends { schema: infer Schema extends z.ZodType }
  ? { ok: true; body: z.input<Schema> }
  : { ok: true };

export type RefusedWithDetails = Refused<ApiErrorCode> & { details?: Omit<ApiErrorResponse, 'code'> };

type Handler<C extends AnyContract> = (input: EndpointInput<C>) => Promise<Replied<C> | RefusedWithDetails>;

type ContractCode<C extends AnyContract> = keyof C['errors'] & ApiErrorCode;

type RefusedCode<Result> = Result extends Refused<infer Code> ? Code : never;

type HandlerCode<H> = H extends (input: never) => Promise<infer Result> ? RefusedCode<Result> : never;

export type ErrorsMismatch<C extends AnyContract, H> = [Exclude<HandlerCode<H>, ContractCode<C>>] extends [never]
  ? [Exclude<ContractCode<C>, HandlerCode<H>>] extends [never]
    ? []
    : [`the contract lists codes the handler never returns: ${Exclude<ContractCode<C>, HandlerCode<H>>}`]
  : [`the handler returns codes the contract does not list: ${Exclude<HandlerCode<H>, ContractCode<C>>}`];

export function handlerFor<C extends AnyContract, H extends Handler<C>>(_declared: C, handler: H): H {
  return handler;
}

export function reply<Body>(body: Body): { ok: true; body: Body } {
  return { ok: true, body };
}

interface ParsedInput {
  params: unknown;
  body: unknown;
}

type HandlerResult = Promise<{ ok: true; body?: unknown } | RefusedWithDetails>;

type ErasedHandler = (input: never) => HandlerResult;

export interface Endpoint {
  readonly contract: AnyContract;
  readonly handler: ErasedHandler;
}

export interface EndpointGroup {
  readonly tag: string;
  readonly endpoints: readonly Endpoint[];
}

export function endpoint<const C extends AnyContract, H extends Handler<C>>(
  declared: C,
  handler: H,
  ..._errorsMatch: ErrorsMismatch<C, H>
): Endpoint {
  return { contract: declared, handler };
}

function parseOrSkip(schema: z.ZodType | undefined, value: unknown) {
  return schema ? schema.safeParse(value) : { success: true as const, data: undefined };
}

async function handle({ contract: declared, handler }: Endpoint, guards: AccessGuards, req: Request, res: Response) {
  const access = await guards[declared.access](req);
  if (!access.ok) {
    sendError(res, access.code);
    return;
  }
  const params = parseOrSkip(declared.params, req.params);
  if (!params.success) {
    sendError(res, apiErrorCode.not_found);
    return;
  }
  const body = parseOrSkip(declared.body, req.body);
  if (!body.success) {
    sendError(res, apiErrorCode.invalid_request);
    return;
  }
  const input: ParsedInput = { ...access.context, params: params.data, body: body.data };
  const result = await (handler as (input: ParsedInput) => HandlerResult)(input);
  if (!result.ok) {
    sendError(res, result.code, result.details);
    return;
  }
  const { response } = declared;
  if (response.status === 204) {
    res.status(204).end();
    return;
  }
  res.status(response.status).json(response.schema.parse(result.body));
}

function expressPath(path: string) {
  return path.replaceAll(/\{(\w+)\}/g, ':$1');
}

export function endpointRouter(groups: readonly EndpointGroup[], guards: AccessGuards): Router {
  const router = Router();
  for (const mounted of groups.flatMap(({ endpoints }) => endpoints)) {
    router[mounted.contract.method](expressPath(mounted.contract.path), (req: Request, res: Response) =>
      handle(mounted, guards, req, res),
    );
  }
  return router;
}
