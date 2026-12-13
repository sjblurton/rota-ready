# Each API endpoint declares a contract, and the contract mounts the route, parses its input and builds the OpenAPI docs

API docs written by hand drift from the code. So each endpoint now declares one contract, and the running API and its docs both read it (#466, decided in a grilling on 2026-12-12). Roles was the first feature converted. Users, Venues, Bank Holidays, Unavailable Dates, Unavailable Every Week, Shift Needs, Opening Hours and Health followed (#467), then Departments, Special Days, Staff Members and Staff Links (#468), then Rota's Shift endpoints (#445) and the rest of Rota (#446, #447), except Ask about this week, which streams its answer as server-sent events and keeps its Express handler for now; every other feature keeps its Express router until its own ticket converts it.

## The contract

An endpoint folder (ADR-0019) holds `<endpoint>-contract.ts`, built with `contract()` from `src/contracts/endpoint.ts`:

```ts
export const renameRoleContract = contract({
  method: 'patch',
  path: '/api/venues/{venueId}/roles/{roleId}',
  access: 'venueMember',
  summary: 'Rename an active Role',
  description: "Staff Members and Shifts keep the Role, so they show the new name, past Weeks' Shifts included.",
  params: rolePathSchema,
  body: renameRoleSchema,
  response: { status: 200, schema: roleSchema },
  errors: { not_found: 404, role_name_taken: 409 },
});
```

- **`path`** uses OpenAPI's `{param}` form. `params` must parse every placeholder in it, or `contract()` fails typecheck.
- **`params`, `body` and `response.schema`** are Zod schemas from `packages/shared`. A response with no body is `{ status: 204 }`.
- **`access`** is one of `public`, `identity`, `user`, `venueMember` or `staffLink`.
- **`errors`** lists each `{ code }` the handler can return, with its status. The status must be the one `apiErrorStatus` in `lib/http-errors.ts` gives that code, so one code always means one status.
- **`summary`** is a required one-line English sentence with no full stop, which Scalar shows as the heading and in its sidebar, and **`description`** an optional longer one.

The feature's router calls `endpoint(contract, controller(service))` for each endpoint and returns them as a group with its tag (`Roles`). `createApp` passes the groups to `endpointRouter`, which mounts them, and to `openApiDocument`. A route can't be mounted without a contract, so there is no route the docs leave out.

## What `endpoint()` does for every request

1. **Access:** runs the guard for `access` from `src/contracts/access.ts`. `identity` needs a valid access token, whether or not its User exists yet (401), which only recording a sign-in (`PUT /api/me`) uses. `user` needs a signed-in User (401, 403), `venueMember` also needs a membership of the path's Venue (404, ADR-0001), and `staffLink` needs the Staff Link token in the path to belong to an active Staff Member (404, ADR-0002). The guard always runs first, so a Staff Link token is checked before the body is parsed.
2. **Params:** parses them with `params`. A malformed id is a 404 `not_found`, as the routers did before.
3. **Body:** parses it with `body`. A failure is a 400 `invalid_request`.
4. **Handler:** calls the controller with `{ params, body, ...context }`, where the context is what the guard found (`venue` and `userId` for `venueMember`). The controller wraps its handler in `handlerFor(contract, handler)`, which types the handler's input from the contract with no annotation and keeps its inferred return type, so the errors check below still sees every code. It calls its service and returns `reply(body)`, `{ ok: true }` for a 204, or the service's `Refused` result. A refusal may also carry `details`, which `endpoint()` sends beside the `code` (an add or edit Shift that overlaps a Shift in another Department sends `otherDepartmentShift`).
5. **Response:** a refusal is sent as `{ code }` with its status. A reply is parsed with `response.schema` before it's sent, so a response that breaks its schema is a 500, not a silent change to the API.

ADR-0010's layers stay: the controller still turns a service result into a response, and the service and data layers don't change. The controller no longer touches Express.

## Errors match in both directions

`endpoint()` compares the contract's `errors` with the codes the handler's return type can hold. A code the handler returns that the contract leaves out, or a code the contract lists that the handler never returns, adds a third required argument to the call, so `tsc` fails with "Expected 3 arguments", and the argument's type names the codes. `rename-role.errors-match.test.ts` checks both directions with `expectTypeOf`, which `pnpm typecheck` checks. A type test like it sits in the endpoint folder as `<endpoint>.errors-match.test.ts`, beside the HTTP tests ADR-0019 names.

The guard's codes (401, 403, 404), the params 404 and the body 400 are added by `endpoint()` and don't go in `errors`, unless the handler can also return one of them, as merge Role does with `invalid_request`.

## The docs

`openApiDocument` builds an OpenAPI 3.1 document from every contract when the API starts, so there is no generated file to commit or keep in step. Schemas come from Zod 4's `z.toJSONSchema`, which writes JSON Schema 2020-12, the dialect OpenAPI 3.1 uses: request schemas as `io: 'input'`, responses as `io: 'output'`. Each operation lists its summary, description, access (as text, as `x-access`, and as the bearer scheme for `identity`, `user` and `venueMember`), path parameters, request body, response, and every error code grouped by status.

The API serves the document at `/api/openapi.json` and Scalar (`@scalar/express-api-reference`) at `/api/docs`. Both are public in production, with no sign-in, because the API's shape is no secret and the docs are part of what this project shows. Render rewrites `/api/*` from the web app's domain to the API, so both work on the web app's domain too. Scalar's page loads its script from the jsDelivr CDN; the API sets no Content-Security-Policy, so nothing blocks it.

A test validates the served document against the OpenAPI 3.1 schema with `@seriousme/openapi-schema-validator`, and HTTP tests check both routes.

## Docs text is not UI text

`summary`, `description` and the group tag are developer documentation in English. They are not shown to Owners or Staff Members, so they are not UI text and are exempt from the `t()` rule (ADR-0005). API errors still return only `{ code }`.

## Where the code lives

`src/contracts/` holds `endpoint()`, the access guards, the document builder and the docs router. It sits beside `lib/` rather than in it, because the guards need the Venue Member and Staff Link checks from `features/`, which `lib/` may not import (ADR-0010). The checks themselves stay in their features: `venueMemberOf` in `features/venues/require-venue-member.ts`, `signedInUserOf` in `features/users/require-user.ts`, both returning a result, built with `found()` and `refuse()` from `lib/service-result.ts`, rather than sending a response.

A check that needs more than the guard gives, such as the path's Department (`departmentOfVenue` in `features/departments/require-department.ts`) or a plan feature, runs in the controller and returns its refusal like a service, so its codes go in `errors`.

## Considered Options

- **A framework that owns routing and docs** (tRPC, ts-rest, Hono with zod-openapi, NestJS): proven. But each replaces Express routing or the controller layer, so ADR-0010's layers and ADR-0019's endpoint folders would change shape for every feature at once, for what a few hundred lines of our own do. Rejected.
- **An OpenAPI library to write the document** (`zod-openapi`, `@asteasolutions/zod-to-openapi`): handles more cases. But Zod 4 writes JSON Schema 2020-12 itself, and the document needs only paths, parameters, bodies and responses. Rejected.
- **Docs comments or a hand-written spec:** no new code. But nothing would stop them drifting from the routes, which is the problem this solves, and ADR-0011 bans comments. Rejected.
- **Guards attached per route as middleware, as before:** familiar. But the contract couldn't say who may call the route, so the docs couldn't either. Rejected.
- **Errors listed without a type check:** simpler types. But a new refusal in a service would go undocumented until someone noticed. Rejected.
- **Docs behind sign-in, or only outside production:** keeps the API's shape private. But there is nothing secret in it, and a reviewer of this project should be able to read the docs on the live site. Rejected.
- **A per-endpoint status for each code:** more freedom. But the web app reads `{ code }`, and one status per code keeps every client simple. Rejected.
