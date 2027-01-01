import { z } from 'zod';
import { apiErrorStatus } from '#src/lib/http-errors.js';
import type { Access } from '#src/contracts/checks/access.js';
import { listedErrorCodes } from '#src/contracts/listed-error-codes.js';
import type { AnyContract, EndpointGroup } from '#src/contracts/endpoint.js';

const BEARER_SCHEME = 'supabaseAccessToken';

const accessDocumentation: Record<Access, { description: string; bearerToken: boolean }> = {
  public: { description: 'Anyone.', bearerToken: false },
  identity: { description: 'Anyone with a valid access token, before their User exists.', bearerToken: true },
  user: { description: 'A signed-in User.', bearerToken: true },
  operator: {
    description:
      'The Operator: a signed-in User whose email is in `OPERATOR_EMAILS`. Anyone else, an Owner or someone signed out, gets a 404.',
    bearerToken: true,
  },
  venueOwner: {
    description:
      "A signed-in User who is the Owner of the path's Venue. A Manager of the Venue, a member of another Venue and an outsider all get a 404.",
    bearerToken: true,
  },
  venueViewer: {
    description:
      "A signed-in User who is the Owner of the path's Venue, or a Manager of it on Pro. The Owner sees every Department. A Manager sees only the Departments they have Can view or Can edit on, and a Department with No access is left out as if it did not exist. A member of another Venue and an outsider get a 404.",
    bearerToken: true,
  },
  departmentViewer: {
    description:
      "A signed-in User who is the Owner of the path's Venue, or a Manager of it on Pro with Can view or Can edit on the path's Department. A Manager with No access to the Department gets the same 404 as for a Department that does not exist. A member of another Venue and an outsider get a 404.",
    bearerToken: true,
  },
  departmentEditor: {
    description:
      "A signed-in User who is the Owner of the path's Venue, or a Manager of it on Pro with Can edit on the path's Department. A Manager with Can view or No access on it gets the same 404 as for a Department that does not exist. A member of another Venue and an outsider get a 404.",
    bearerToken: true,
  },
  venueEditor: {
    description:
      "A signed-in User who is the Owner of the path's Venue, or a Manager of it on Pro with Can edit on at least one Department. A Manager with only Can view or No access, a member of another Venue and an outsider all get a 404.",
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

function errorResponses(declared: AnyContract) {
  const codesByStatus = Map.groupBy(listedErrorCodes(declared), (code) => apiErrorStatus[code]);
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

type AnswersOfArguments = { schema: z.ZodType; managerSchema?: z.ZodType };

function answersOf({ schema, managerSchema }: AnswersOfArguments) {
  return managerSchema ? z.union([schema, managerSchema]) : schema;
}

function successResponse({ response }: AnyContract) {
  if (response.status === 204) {
    return { '204': { description: 'No content' } };
  }
  if ('events' in response) {
    return {
      '200': {
        description: 'A stream of server-sent events. Each one has an `event` name and JSON `data`.',
        content: { 'text/event-stream': { schema: z.toJSONSchema(response.events, { io: 'output' }) } },
      },
    };
  }
  if ('contentType' in response) {
    return {
      '200': { description: 'OK', content: { [response.contentType]: { schema: { type: 'string' } } } },
    };
  }
  return {
    [String(response.status)]: {
      description: 'OK',
      content: { 'application/json': { schema: z.toJSONSchema(answersOf(response), { io: 'output' }) } },
    },
  };
}

function operation(declared: AnyContract, tag: string) {
  const { description, bearerToken } = accessDocumentation[declared.access];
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
        required: !declared.body.safeParse(undefined).success,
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
