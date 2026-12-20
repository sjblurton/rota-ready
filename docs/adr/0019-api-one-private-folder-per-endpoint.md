# apps/api puts each endpoint in its own private folder inside its feature

Superseded in part by ADR-0024: tests of a whole endpoint move from beside the code to its `__test__/` folder (rule 2). A unit test of one file stays beside it.

Superseded in part by ADR-0021: its layout of a feature (the root of shared files and tests) moves to `modules/` and `__test__/`. Endpoint folders, rules 1, 3, 4, 5 and 6, and the controller lint stand.

Extended by ADR-0020 (#466): an endpoint folder also holds `<endpoint>-contract.ts`, and a converted feature's router returns its endpoints for `createApp` to mount, rather than an Express router. Roles' `role-key-param.ts` went, because the contract's `params` schema checks `:roleId`.

ADR-0010 kept each API feature flat: a few `<concept>-<layer>.ts` files and every test beside them. Two things went wrong as features grew. Test files far outnumber code files (55 to 13 in `rota/`), so a flat folder hid which test covers which endpoint. And one service per concept kept every endpoint's rules in one file: `rota-service.ts` grew to 555 lines. Now a feature is its router, and each endpoint the router mounts gets its own private folder holding its layers and its tests (#442, decided in a grilling on 2026-12-12).

```
routes/<feature>/              a feature is its router
  <feature>-router.ts            mounts every endpoint
  <concept>-data.ts …            only what 2+ endpoints, or another feature, share
  <rule>.test.ts                 tests that span endpoints; migration tests
  <endpoint>/                    one folder per endpoint, private
    <endpoint>-controller.ts
    <endpoint>-service.ts        every endpoint has one, even a pass-through
    <endpoint>-data.ts           only when it has queries of its own
    <endpoint>.<situation>.test.ts
```

Roles is the first feature moved:

```
routes/roles/
  role-router.ts
  role-data.ts                   queries other endpoints and features share
  role-key.ts                    the { id, venueId } key four services take
  picking-an-archived-role.test.ts
  add-role/
    add-role-contract.ts         method, path, access, schemas and errors (ADR-0020)
    add-role-controller.ts
    add-role-service.ts
    add-role-data.ts
    add-role.test.ts
  archive-role/ …  list-roles/ …  merge-role/ …  move-role/ …  rename-role/ …
```

## The rules

1. **A feature is its router.** Inside it there's one folder per endpoint, named for what it does (`publish`, `add-shift`, `get-rota`).
2. **Code and tests live next to their one user,** and move up to the feature root only once a second endpoint or another feature needs them. Tests that span endpoints, and migration tests, sit at the root, named for the rule they cover. A test of one plain module sits next to that module.
3. **ADR-0010's layers stay as separate files** inside an endpoint folder, with its import rules unchanged. **Every endpoint has a service,** so controllers never import data.
4. **One service factory per endpoint,** taking only the dependencies it uses: `create<Endpoint>Service({ … })`. The router builds the ones it mounts, and the dev seed builds the ones it calls.
5. **Every file in an endpoint folder starts with the endpoint's name,** tests included, so editor tabs, stack traces and Vitest output say what a file is.
6. **Endpoint folders are private.** Only their own feature's router, `dev-seed/` and `ready-made-venue/` may import from one. No endpoint imports another endpoint's folder, in the same feature or another one.

`code-style/private-children` checks rule 6 for `./` and `#src/` imports, re-exports and `import()` anywhere in `apps/api`: a file inside `routes/<feature>/<endpoint>/` may be imported only by the files in that folder, by a `*-router.ts` file at `routes/<feature>/`, and by files in `dev-seed/` and `ready-made-venue/`. `code-style/controller-in-endpoint-folder` reports a `*-controller.ts` file anywhere in `apps/api/src/routes` that isn't at `routes/<feature>/<endpoint>/` (#447), so the flat layout can't come back. The rules don't check names (rule 5) or that every endpoint has a service (rule 3); review does.

A service factory returns the endpoint's one function, so a controller takes that function and the router reads `addRoleController(createAddRoleService({ db }))`.

## What this replaces

- **ADR-0010's folder section:** "each glossary concept gets up to four files, named `<concept>-<layer>.ts`", one service per concept, and its test file names (`<concept>.<action>.test.ts`). Its layers, their import rules, lock → check → write, and its testing rules (HTTP tests first, real Postgres, a direct service test only for many combinations) all stand.
- **ADR-0017 for `apps/api`:** its sibling folders private to one file. ADR-0018 already replaced it for `apps/web`, so ADR-0017 no longer covers either app.

## Rollout

Roles moved first (#442), as renames with `git mv` and no logic changes, so every Roles test checks what it did before. The other features move one ticket each. Until a feature moves, it stays flat under ADR-0010: the lint rule only closes folders below a feature, and flat features have none.

## Considered Options

- **Keep features flat and split long services by concept:** no new layout. But tests would still pile up beside the code with nothing saying which endpoint each covers. Rejected.
- **One folder per concept (`rota/shift/`) rather than per endpoint:** fewer folders. But a concept's folder grows the same long service and the same pile of tests, one level down. Rejected.
- **Merge the layers into one file per endpoint:** fewer files. But ADR-0010's import rules between layers would have nothing to check. Rejected.
- **Let endpoints import each other's folders:** less moving up to the root. But then nothing shows what an endpoint shares, and a change to one endpoint could break another without its tests saying so. Rejected.
- **Keep one service factory per feature (`createRoleService`):** the router builds one object. But each endpoint would get every dependency, and the factory would grow back into the long file this ADR splits. Rejected.
