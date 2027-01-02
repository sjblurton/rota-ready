import { apiErrorCode, memberRole, type ApiErrorCode, type ApiErrorResponse } from '@rota-ready/shared';
import { Router, type Request, type Response } from 'express';
import type { z } from 'zod';
import { sendError, type ErrorStatuses } from '#src/lib/http-errors.js';
import type { RecordApiFailure } from '#src/modules/error-records/api-error-recorder.js';
import type { Refused } from '#src/lib/service-result.js';
import type { Access, AccessContext, AccessGuards } from '#src/contracts/checks/access.js';
import { listedErrorCodes } from './listed-error-codes.js';
import type {
  RecordFinders,
  RecordName,
  RecordsCode,
  RecordsContext,
  RecordsParams,
} from '#src/contracts/checks/records.js';

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

type ServerSentEvent = { event: string; data: unknown };

type ContractResponse =
  | { readonly status: 200 | 201; readonly schema: z.ZodType; readonly managerSchema?: z.ZodType }
  | { readonly status: 200; readonly events: z.ZodType<ServerSentEvent> }
  | { readonly status: 200; readonly contentType: 'image/svg+xml' }
  | { readonly status: 204 };

export interface AnyContract {
  readonly method: Method;
  readonly path: string;
  readonly access: Access;
  readonly summary: string;
  readonly description?: string;
  readonly params?: z.ZodType<Record<string, unknown>, Record<string, string>>;
  readonly records?: readonly RecordName[];
  readonly body?: z.ZodType;
  readonly response: ContractResponse;
  readonly errors: Readonly<Partial<Record<ApiErrorCode, number>>>;
}

type PathParameter<Path extends string> = Path extends `${string}{${infer Parameter}}${infer Rest}`
  ? Parameter | PathParameter<Rest>
  : never;

type ParamsMatchingPath<Path extends string> = [PathParameter<Path>] extends [never]
  ? { readonly params?: never }
  : { readonly params: z.ZodType<unknown, { [P in PathParameter<Path>]: string }> };

type RecordsFitParams<C extends AnyContract> = [Parsed<C['params']>] extends [RecordsParams<C['records']>]
  ? unknown
  : { readonly records: 'a record needs a path parameter the contract does not parse' };

type StatusesFromTable<C extends AnyContract> = { readonly errors: ErrorStatuses<keyof C['errors'] & ApiErrorCode> };

type ResponseKey = 'schema' | 'events' | 'contentType';

type NoneBut<Key extends ResponseKey> = Partial<Record<Exclude<ResponseKey, Key>, never>>;

type OneKindOfResponse = {
  readonly response:
    | ({ status: 204 } & NoneBut<never>)
    | ({ status: 200 | 201 } & (NoneBut<'schema'> | NoneBut<'events'> | NoneBut<'contentType'>));
};

export function contract<const C extends AnyContract>(
  declared: C & ParamsMatchingPath<C['path']> & RecordsFitParams<C> & StatusesFromTable<C> & OneKindOfResponse,
): C {
  return declared;
}

type Parsed<Schema> = Schema extends z.ZodType ? z.output<Schema> : undefined;

type EndpointInput<C extends AnyContract> = {
  params: Parsed<C['params']>;
  body: Parsed<C['body']>;
} & AccessContext<C['access']> &
  RecordsContext<C['records']>;

export type EventRun<Event> = (send: (event: Event) => void, signal: AbortSignal) => Promise<void>;

type JsonReply<R> = R extends { schema: infer Schema extends z.ZodType } ? { ok: true; body: z.input<Schema> } : never;
type EventsReply<R> = R extends { events: infer Events extends z.ZodType }
  ? { ok: true; events: EventRun<z.input<Events>> }
  : never;
type TextReply<R> = R extends { contentType: string } ? { ok: true; body: string } : never;
type EmptyReply<R> = R extends { status: 204 } ? { ok: true } : never;

export type Replied<C extends AnyContract> =
  JsonReply<C['response']> | EventsReply<C['response']> | TextReply<C['response']> | EmptyReply<C['response']>;

export type RefusedWithDetails = Refused<ApiErrorCode> & { details?: Omit<ApiErrorResponse, 'code'> };

type Handler<C extends AnyContract> = (input: EndpointInput<C>) => Promise<Replied<C> | RefusedWithDetails>;

type ContractCode<C extends AnyContract> = keyof C['errors'] & ApiErrorCode;

type RefusedCode<Result> = Result extends Refused<infer Code> ? Code : never;

type HandlerCode<H> = H extends (input: never) => Promise<infer Result> ? RefusedCode<Result> : never;

type ReturnedCode<C extends AnyContract, H> = HandlerCode<H> | RecordsCode<C['records']>;

export type ErrorsMismatch<C extends AnyContract, H> = [Exclude<ReturnedCode<C, H>, ContractCode<C>>] extends [never]
  ? [Exclude<ContractCode<C>, ReturnedCode<C, H>>] extends [never]
    ? []
    : [`the contract lists codes the handler never returns: ${Exclude<ContractCode<C>, ReturnedCode<C, H>>}`]
  : [`the handler returns codes the contract does not list: ${Exclude<ReturnedCode<C, H>, ContractCode<C>>}`];

export function handlerFor<C extends AnyContract, H extends Handler<C>>(_declared: C, handler: H): H {
  return handler;
}

export function reply<Body>(body: Body): { ok: true; body: Body } {
  return { ok: true, body };
}

export function replyWithEvents<Event>(events: EventRun<Event>): { ok: true; events: EventRun<Event> } {
  return { ok: true, events };
}

interface ParsedInput {
  params: unknown;
  body: unknown;
}

type HandlerResult = Promise<
  RefusedWithDetails | { ok: true; body?: unknown } | { ok: true; events: EventRun<unknown> }
>;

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

type FindRecord = (input: unknown) => Promise<Refused<ApiErrorCode> | { ok: true; context: object }>;

async function findRecords(names: readonly RecordName[], finders: RecordFinders, input: object) {
  let context: object = {};
  for (const name of names) {
    const located = await (finders[name] as FindRecord)({ ...input, ...context });
    if (!located.ok) {
      return located;
    }
    context = { ...context, ...located.context };
  }
  return { ok: true as const, context };
}

const EVENT_STREAM_HEADERS = {
  'content-type': 'text/event-stream; charset=utf-8',
  'cache-control': 'no-cache, no-transform',
  connection: 'keep-alive',
  'x-accel-buffering': 'no',
};

type SendEventsArguments = {
  res: Response;
  schema: z.ZodType<ServerSentEvent>;
  run: EventRun<unknown>;
  pingIntervalMs: number;
};

function abortedWhenClientLeaves(res: Response) {
  const disconnected = new AbortController();
  if (res.closed) {
    disconnected.abort();
  }
  res.on('close', () => {
    if (!res.writableFinished) {
      disconnected.abort();
    }
  });
  return disconnected.signal;
}

async function sendEvents({ res, schema, run, pingIntervalMs }: SendEventsArguments) {
  const disconnected = abortedWhenClientLeaves(res);
  res.writeHead(200, EVENT_STREAM_HEADERS);
  res.flushHeaders();
  const ping = setInterval(() => res.write(': ping\n\n'), pingIntervalMs);
  res.once('close', () => clearInterval(ping));
  const send = (event: unknown) => {
    const { event: name, data } = schema.parse(event);
    res.write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  await run(send, disconnected);
  clearInterval(ping);
  res.end();
}

export type AnswerSchemaForArguments = { readonly schema: z.ZodType; readonly managerSchema?: z.ZodType };

export function answerSchemaFor({ schema, managerSchema }: AnswerSchemaForArguments, role: unknown) {
  return (role === memberRole.manager && managerSchema) || schema;
}

type HandleArguments = {
  endpoint: Endpoint;
  dependencies: Dependencies;
  req: Request;
  res: Response;
};

async function handle({
  endpoint: { contract: declared, handler },
  dependencies: { guards, finders, pingIntervalMs, recordApiFailure },
  req,
  res,
}: HandleArguments) {
  const listed = new Set(listedErrorCodes(declared));
  const refuseWith = (code: ApiErrorCode, details?: Omit<ApiErrorResponse, 'code'>) => {
    sendError(res, code, details);
    if (!listed.has(code)) {
      recordApiFailure(req, { message: code, stack: '' });
    }
  };
  const access = await guards[declared.access](req);
  if (!access.ok) {
    refuseWith(access.code);
    return;
  }
  const params = parseOrSkip(declared.params, req.params);
  if (!params.success) {
    refuseWith(apiErrorCode.not_found);
    return;
  }
  const records = await findRecords(declared.records ?? [], finders, {
    ...access.context,
    params: params.data,
  });
  if (!records.ok) {
    refuseWith(records.code);
    return;
  }
  const body = parseOrSkip(declared.body, req.body);
  if (!body.success) {
    refuseWith(apiErrorCode.invalid_request);
    return;
  }
  const input: ParsedInput = { ...access.context, ...records.context, params: params.data, body: body.data };
  const result = await (handler as (input: ParsedInput) => HandlerResult)(input);
  if (!result.ok) {
    refuseWith(result.code, result.details);
    return;
  }
  const { response } = declared;
  if ('events' in response && 'events' in result) {
    await sendEvents({ res, schema: response.events, run: result.events, pingIntervalMs });
    return;
  }
  if ('contentType' in response && 'body' in result) {
    res.status(response.status).type(response.contentType).send(result.body);
    return;
  }
  if (!('schema' in response)) {
    res.status(204).end();
    return;
  }
  const schema = answerSchemaFor(response, 'role' in access.context ? access.context.role : undefined);
  res.status(response.status).json(schema.parse('body' in result ? result.body : undefined));
}

function expressPath(path: string) {
  return path.replaceAll(/\{(\w+)\}/g, ':$1');
}

interface Dependencies {
  guards: AccessGuards;
  finders: RecordFinders;
  pingIntervalMs: number;
  recordApiFailure: RecordApiFailure;
}

export function endpointRouter(groups: readonly EndpointGroup[], dependencies: Dependencies): Router {
  const router = Router();
  const mountedEndpoints = groups.flatMap(({ endpoints }) => endpoints);
  for (const mounted of mountedEndpoints) {
    router[mounted.contract.method](expressPath(mounted.contract.path), (req: Request, res: Response) =>
      handle({ endpoint: mounted, dependencies, req, res }),
    );
  }
  return router;
}
