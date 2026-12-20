# apps/api splits into routes, for what the API serves, and modules, for the domain code routes share

Superseded in part by ADR-0024: rule 6 (a module's tests sit beside its files) now covers only unit tests of one file. Tests of a whole module go in a `__test__/` folder.

Supersedes ADR-0019's layout of a feature (its root of shared files and tests). Its endpoint folders, their rules 1, 3, 4, 5 and 6, and its lint for controllers stand. ADR-0010's layers, import rules and lock → check → write stand. Decided in the #511 grilling on 2026-12-13.

After the Rota split (#445–#447), `features/rota/` held 13 endpoint folders and 22 loose files at its root. Each loose file followed ADR-0019 (anything a second endpoint or another feature uses moves up to the feature root), but the root mixed four kinds of thing: modules with their own data and tests (Until Close, Shift notifications, Notify Staff), shared Shift and Rota pieces, app wiring, and tests that span endpoints. It read as an unfinished move, and Until Close, which Departments, Opening Hours and Special Days use, looked like it belonged to Rota.

```
apps/api/src/
  routes/<area>/
    <area>-router.ts     mounts the area's endpoints
    <endpoint>/          one private folder per endpoint (ADR-0019)
    __test__/            tests that span the area's endpoints, and migration tests
  modules/<idea>/        domain code two or more routes or modules share
  lib/                   infrastructure with no domain concept, as before
```

## The rules

1. **`routes/` and `modules/` replace `features/`.** A route area is named as its feature was (`rota`, `roles`, `staff-links`). `apps/web` keeps its own layout (ADR-0018).
2. **Code only one endpoint uses stays in that endpoint's folder,** service and data included. An endpoint folder is private, as ADR-0019 rule 6 says.
3. **A module holds only shared code, and is named for a domain idea,** such as `until-close`, `shift-notifications`, `notify-staff`, `shifts` or `rotas`. It is never named for an endpoint: a module that would be called `add-shift` belongs in the `add-shift` endpoint folder.
4. **An area's root holds only its router, its endpoint folders and `__test__/`.** No shared code file sits there, however small; it goes to a module (Roles' data and key helper go to `modules/roles/`). `code-style/area-root-holds-only-router` reports any file directly in `routes/<area>/` that isn't a `*-router.ts` file.
5. **Modules never import routes.** Routes and other modules may import any non-test file of a module, for now. `code-style/no-routes-in-modules` reports a file under `modules/` that imports anything under `routes/`, through `./`, `../` or `#src/`, as an import, re-export or `import()`. Narrowing each module to one public file is a later step, module by module, once the move is done.
6. **A module's tests sit beside its files,** as an endpoint folder's do. HTTP tests that span endpoints sit in the area's `__test__/`, named for their rule.

## Considered Options

- **A module as a top-level feature with no router** (`features/until-close/`): no lint change, but `features/` would hold two kinds of folder and break "a feature is its router". Rejected for naming the two kinds outright.
- **Module folders inside a feature** (`rota/until-close/`): Rota keeps ownership, but the private-folders lint would need a way to tell a module folder from an endpoint folder, and Until Close isn't Rota's. Rejected.
- **Every service in `modules/`, routes holding only contract, controller and HTTP tests:** any caller could reuse any operation, but a one-caller service such as Rename Role would live apart from its endpoint, and modules would mirror endpoint names. Rejected: a service moves only when a second caller needs it, and then only the shared part, named for what it is.
- **Small helpers allowed at an area's root:** fewer tiny modules, but "small" is a judgement call and Rota's root would keep about 8 loose files. Rejected.
- **One public file per module now, or an entry file that re-exports the rest:** the first mixes logic changes into a big move, and the second is a barrel, which ADR-0010 bans. Deferred to a later ticket.
- **One PR for the whole move:** one review, but a diff of renames too big to check and in conflict with everything open. Rejected for three PRs in a row.
