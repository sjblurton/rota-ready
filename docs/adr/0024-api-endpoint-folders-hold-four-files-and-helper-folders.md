# An API endpoint folder holds four files and three helper folders, and tests of the whole endpoint sit in __test__

Replaces ADR-0019's rule 2 where it puts an endpoint's tests beside its code, and changes ADR-0021's rule 6 (a module's tests sit beside its files) for tests of a whole module. Everything else in both stands. Decided with the Owner in #769 on 2026-12-20.

On 20 December 2026, 14 of the 23 files in `routes/rota/draft/` were tests and five more were helpers for the service. Opening the folder did not show the contract, controller, service and data files first. There were 183 tests beside the code across 74 endpoint folders.

```
routes/<area>/<endpoint>/
  <endpoint>-contract.ts
  <endpoint>-controller.ts
  <endpoint>-service.ts
  <endpoint>-data.ts
  __test__/              tests of the endpoint as a whole
  <file>.test.ts         a unit test sits beside the one file it tests
  service-utils/         code only the service uses
  controller-utils/      code only the controller uses
  data-utils/            code only the data file uses
```

## The rules

1. **An endpoint folder's top level holds only its contract, controller, service and data files.** Each is optional, as before. `code-style/endpoint-folder-holds-only-layers` reports any other file there, and any other subfolder, and the message names the folders to use.
2. **`__test__/` holds tests of the endpoint as a whole, and a unit test of one file sits beside that file.** The name before its first dot decides: `draft-prompt.test.ts` tests `draft-prompt.ts`, so it sits next to it, in `service-utils/`, and so does a unit test split by situation, such as `draft-prompt.caps.test.ts`. A test whose name matches no code file, such as `add-role.test.ts` or `rename-role.errors-match.test.ts`, goes in the endpoint's `__test__/`. Tests of a whole area go in the area's `__test__/`, and so does a test of its router. `code-style/test-placement` reports both mistakes under `routes/` and names where the test goes. Test files keep their names.
3. **A helper goes in the utils folder of the layer that uses it.** Part of a service moved to its own file, to keep the service short, also goes in `service-utils/`. Files keep their names when they move. A helper that two layers use needs its own decision: until then, the layer that owns it keeps it and the other imports only its types.
4. **A layer imports runtime code only from its own utils folder.** `code-style/no-other-layer-utils` reports a controller importing from `service-utils/`, and the other pairs. Importing a type is allowed, because `get-rota-response.ts` uses a type from `get-rota-shift-warnings.ts`.
5. **A utils folder follows its layer's import rules from ADR-0010.** `controller-utils/` cannot import the data layer, `service-utils/` cannot import Express or a controller, and `data-utils/` cannot import a service or a controller. `code-style/no-try-in-services` stays on `*-service.ts` files only.
6. **The whole endpoint folder stays private (ADR-0019 rule 6),** including `__test__/` and the utils folders. Files in one endpoint folder may import each other, and no other endpoint may import any of them.
7. **Nobody creates an empty utils folder.** An endpoint gets one when it has a helper for it.

## What this replaces

- **ADR-0019 rule 2,** "code and tests live next to their one user", for the tests of a whole endpoint. They go in the endpoint's `__test__/`. Unit tests of one file stay beside it. Tests that span an area's endpoints already sit in the area's `__test__/` (ADR-0021).
- **ADR-0021 rule 6,** "a module's tests sit beside its files", for tests of a whole module. They go in the module's `__test__/`. Unit tests of one file stay beside it. A later pull request moves them, and until then no lint rule covers `modules/`.

## Rollout

The rules check only the areas already moved. `areasNotYetMoved` in `packages/eslint-config/src/configs/api-layers.ts` lists the others. Each later pull request moves some areas with `git mv` and deletes their names from the list, and the last one deletes the list. `roles` and `departments` moved first, then `rota`, `staff-links`, `staff-members`, `unavailable-dates`, `unavailable-every-week`, `operator`, `venues`, `shift-needs`, `managers` and `users`. The rule against importing another layer's utils folder is on everywhere. Tests of a whole module or folder in `modules/`, `contracts/`, `dev-seed/`, `ready-made-venue/`, `dev-tools/` and `lib/` move in a later pull request, and their rule turns on then. 14 tests under `apps/api/src` are already named for a file beside them and stay where they are.

## Considered Options

- **Keep every test beside the code:** no move. But the main files stay buried under tests. Rejected.
- **Every test in `__test__/`, unit tests too:** one rule with no judgement. But a unit test then sits away from the one file it tests, and the Owner wants it beside that file. Rejected.
- **One `utils/` folder per endpoint:** fewer folders. But a reader cannot tell which layer a helper is for, and nothing can lint that a controller does not reach a service's helper. Rejected.
- **Helpers beside the four files, named for their layer:** no new folders. But `draft` would still have nine files at its top level. Rejected.
- **Shared utils folders per area:** helpers two endpoints use. That is what `modules/` is for (ADR-0021). Rejected.
