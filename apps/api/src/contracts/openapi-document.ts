import { apiErrorCode, type ApiErrorCode } from '@rota-ready/shared';
import { z } from 'zod';
import { apiErrorStatus } from '#src/lib/http-errors.js';
import { accessErrors, type Access } from './access.js';
import type { AnyContract, EndpointGroup } from './endpoint.js';

const BEARER_SCHEME = 'supabaseAccessToken';

const accessDocs: Record<Access, { description: string; bearerToken: boolean }> = {
  public: { description: 'Anyone.', bearerToken: false },
  identity: { description: 'Anyone with a valid access token, before their User exists.', bearerToken: true },
  user: { description: 'A signed-in User.', bearerToken: true },
  operator: {
    description:
      'The Operator: a signed-in User whose email is in `OPERATOR_EMAILS`. Anyone else, an Owner or someone signed out, gets a 404.',
    bearerToken: true,
  },
  venueMember: {
    description: "A signed-in User who is a member of the path's Venue. Another Venue's ids get a 404.",
    bearerToken: true,
  },
  staffLink: {
    description:
      "The Staff Member whose Staff Link token is in the path. An unknown or archived Staff Member's token gets a 404.",
    bearerToken: false,
  },
};

function pathParameters(params: z.ZodType) {
  const { properties = {} } = z.toJSONSchema(params, { io: 'input' });
  return Object.entries(properties).map(([name, schema]) => ({ name, in: 'path', required: true, schema }));
}

function errorCodesOf(declared: AnyContract): ApiErrorCode[] {
  const codes = new Set<ApiErrorCode>(Object.keys(accessErrors[declared.access]) as ApiErrorCode[]);
  if (declared.params) codes.add(apiErrorCode.not_found);
  if (declared.body) codes.add(apiErrorCode.invalid_request);
  for (const code of Object.keys(declared.errors) as ApiErrorCode[]) codes.add(code);
  return [...codes];
}

function errorResponses(declared: AnyContract) {
  const codesByStatus = Map.groupBy(errorCodesOf(declared), (code) => apiErrorStatus[code]);
  return Object.fromEntries(
    [...codesByStatus].map(([status, codes]) => [
      String(status),
      {
        description: codes.join(', '),
        content: {
          'application/json': {
            schema: {
              type: 'object',
              properties: { code: { type: 'string', enum: codes } },
              required: ['code'],
              additionalProperties: false,
            },
          },
        },
      },
    ]),
  );
}

function successResponse({ response }: AnyContract) {
  if (response.status === 204) return { '204': { description: 'No content' } };
  if ('events' in response) {
    return {
      '200': {
        description: 'A stream of server-sent events. Each one has an `event` name and JSON `data`.',
        content: { 'text/event-stream': { schema: z.toJSONSchema(response.events, { io: 'output' }) } },
      },
    };
  }
  return {
    [String(response.status)]: {
      description: 'OK',
      content: { 'application/json': { schema: z.toJSONSchema(response.schema, { io: 'output' }) } },
    },
  };
}

function operation(declared: AnyContract, tag: string) {
  const { description, bearerToken } = accessDocs[declared.access];
  return {
    tags: [tag],
    summary: declared.summary,
    description: [declared.description, `**Access:** ${description}`]
      .filter((paragraph) => paragraph !== undefined)
      .join('\n\n'),
    'x-access': declared.access,
    security: bearerToken ? [{ [BEARER_SCHEME]: [] }] : [],
    ...(declared.params && { parameters: pathParameters(declared.params) }),
    ...(declared.body && {
      requestBody: {
        required: true,
        content: { 'application/json': { schema: z.toJSONSchema(declared.body, { io: 'input' }) } },
      },
    }),
    responses: { ...successResponse(declared), ...errorResponses(declared) },
  };
}

export function openApiDocument(groups: readonly EndpointGroup[]) {
  const operations = groups.flatMap(({ tag, endpoints }) =>
    endpoints.map(({ contract: declared }) => ({ declared, tag })),
  );
  const byPath = Map.groupBy(operations, ({ declared }) => declared.path);
  return {
    openapi: '3.1.1',
    info: {
      title: 'Rota Ready API',
      version: '1',
      description:
        'Every error responds with `{ code }`. Endpoints not listed here are not yet described by a contract.',
    },
    tags: groups.map(({ tag }) => ({ name: tag })),
    paths: Object.fromEntries(
      [...byPath].map(([path, onPath]) => [
        path,
        Object.fromEntries(onPath.map(({ declared, tag }) => [declared.method, operation(declared, tag)])),
      ]),
    ),
    components: {
      securitySchemes: {
        [BEARER_SCHEME]: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'A Supabase Auth access token.',
        },
      },
    },
  };
}

export type OpenApiDocument = ReturnType<typeof openApiDocument>;
