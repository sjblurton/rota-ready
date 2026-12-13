# apps/api groups code into feature folders, each split into router, controller, service and data

Partly superseded by ADR-0019 (#442): a feature is now its router, with one private folder per endpoint holding that endpoint's layers and tests. This ADR's folder layout (one file per concept and layer, one service per concept) and its test file names are replaced. Its layers, their import rules, lock → check → write and its testing rules stand.

In a feature converted to contracts (ADR-0020), `endpoint()` parses the params and body and applies the access check, so the controller receives parsed input and returns a result rather than writing to Express.

`apps/api/src/features/` holds one folder per area of the glossary, matching `apps/web` (ADR-0008): `venues/`, `staff-members/`, `rota/`, `staff-links/` and `users/`. Inside a feature, each glossary concept gets up to four files, named `<concept>-<layer>.ts`. A feature has one router, which mounts its paths and middleware.

- **Router** (`rota-router.ts`): paths, middleware and param checks. Nothing else.
- **Controller** (`shift-controller.ts`): parses the body and params, calls a service, and turns its result into a status and a body. It builds the response through the shared schemas (for example `toShift`, which needs the clock for `started`), and sends refusals as `{ code }` (ADR-0005).
- **Service** (`shift-service.ts`): the business rules, such as Shift overlap, Week bounds and Archive needing no upcoming Shifts. A service opens its own `db.$transaction` and takes any row locks. A service that can refuse returns `{ ok: true, … } | { ok: false, code }`, with `code` narrowed to the `ApiErrorCode`s that service can produce. It never throws for a refusal the Owner should see.
- **Data** (`shift-data.ts`): Prisma queries. Each function takes the Prisma client or a transaction client, so the service decides what runs together. It returns Prisma rows. Row locks (on the Staff Member for overlap and Archive checks, on the Rota for deleting a Shift, and on the User for creating their Venue) are raw `SELECT … FOR UPDATE`, because Prisma Client can't take row locks.

Services read lock → check → write, and never catch. A service takes the row lock its write needs, checks that the rows exist and the name or email is free, and only then writes; when a refusal could follow an earlier write in the same transaction, it checks everything before the first write. It never uses a database error to make a business decision: a caught P2002 can't say which unique index fired, so a later index would quietly give the wrong refusal, and a refusal that relies on a throw to roll back an earlier write breaks once nothing throws. The unique indexes stay as a backstop, and one firing is a 500 that points at a missing lock. Outside calls (email, later the AI) return a result rather than throwing, as `EmailSender.send` does, so a service decides from the result without a catch. ESLint's `code-style/no-try-in-services` rule reports any `try` in a `*-service.ts` file.

Infrastructure with no domain concept lives in `lib/`: the database client, the clock, `http-errors` and JWT verification. The Venue Member check, which is ADR-0001's 404 scoping, lives in `features/venues/` because it names a glossary concept, and every venue router imports it. `app.ts` (the `createApp` factory) and `server.ts` stay at the root. `/api/health` became `features/health/` when it got its contract (#467), because every contract lives in an endpoint folder (ADR-0019, ADR-0020). A feature imports any file from another feature directly, with no barrel files. Imports from another folder go through Node subpath imports declared in `apps/api/package.json` (`#src/…` and `#test/…`). Node resolves these itself, so they work in tests, in development and in the built server. Only same-folder imports use `./`. An endpoint's folder is private to it, its feature's router and the dev seed (ADR-0019).

ESLint (`no-restricted-imports`) enforces these import rules:

| Files | May not import |
|---|---|
| routers, controllers | the Prisma client, `lib/db`, data files |
| services | `express`, controllers, routers |
| data | `express`, services, controllers, routers |
| `lib/` | `features/` |

API tests through HTTP stay the default. In a feature not yet moved to endpoint folders, each route's tests sit next to the code in `<concept>.<action>.test.ts`; in a moved one they sit in the endpoint's folder as ADR-0019 names them, split into `<concept>.<action>.<area>.test.ts` files once one goes over the test file budget in the scenario-tests skill. They cover auth, the 404 for another venue's resource, statuses and `{ code }`. A service may also get a `<concept>-service.test.ts` that calls it directly, but only when a rule has more combinations than the HTTP tests can cover comfortably. It runs against real Postgres with the shared seed and clock helpers, and never fakes our own code.

## Considered Options

- **Top-level layer folders (`routes/`, `controllers/`, `services/`, `data/`)**: each layer is easy to see at a glance. But every feature change touches four folders, and the backend would read differently from `apps/web`. Rejected.
- **One file per resource, as before**: no ceremony. But Express wiring, parsing, rules and Prisma calls were mixed in one file, and `rotas.ts` was growing with every Rota ticket. Rejected.
- **Controllers or data functions owning transactions**: in a controller, the HTTP layer would have to know about locking. In data functions, a rule spanning several queries couldn't share one lock, which is the case the lock exists for. Rejected.
- **Services throwing a typed error that middleware turns into `{ code }`**: thinner controllers. But the possible refusals disappear from the signature, so nothing makes anyone handle or test them. Rejected.
- **Services returning the API shape**: one-line controllers. But services would depend on the HTTP contract, and service tests would assert on JSON instead of domain values. Rejected.
- **Unit tests for services with a faked data layer**: fast. But they break the rule against faking our own system and the real-Postgres requirement. Rejected.
