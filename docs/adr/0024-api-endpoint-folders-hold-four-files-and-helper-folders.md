# An API endpoint folder holds four files and three helper folders, and every test sits in a __test__ folder

Replaces ADR-0019's rule 2 where it puts tests beside their code, and ADR-0021's rule 6 (a module's tests sit beside its files). Everything else in both stands. Decided with the Owner in #769 on 2026-12-20.

On 20 December 2026, 14 of the 23 files in `routes/rota/draft/` were tests and five more were helpers for the service. Opening the folder did not show the contract, controller, service and data files first. There were 183 tests beside the code across 74 endpoint folders.

```
routes/<area>/<endpoint>/
  <endpoint>-contract.ts
  <endpoint>-controller.ts
  <endpoint>-service.ts
  <endpoint>-data.ts
  __test__/              the endpoint's tests
  service-utils/         code only the service uses
  controller-utils/      code only the controller uses
  data-utils/            code only the data file uses
```

## The rules

1. **An endpoint folder's top level holds only its contract, controller, service and data files.** Each is optional, as before. `code-style/endpoint-folder-holds-only-layers` reports any other file there, and any other subfolder, and the message names the folders to use.
2. **Every API test sits in a `__test__/` folder** beside the code it covers. `code-style/tests-in-test-folder` reports a test anywhere else under `routes/` and names the `__test__/` path it belongs in. The test files keep their names.
3. **A helper goes in the utils folder of the layer that uses it.** Part of a service moved to its own file, to keep the service short, also goes in `service-utils/`. Files keep their names when they move. A helper that two layers use needs its own decision: until then, the layer that owns it keeps it and the other imports only its types.
4. **A layer imports runtime code only from its own utils folder.** `code-style/no-other-layer-utils` reports a controller importing from `service-utils/`, and the other pairs. Importing a type is allowed, because `get-rota-response.ts` uses a type from `get-rota-shift-warnings.ts`.
5. **A utils folder follows its layer's import rules from ADR-0010.** `controller-utils/` cannot import the data layer, `service-utils/` cannot import Express or a controller, and `data-utils/` cannot import a service or a controller. `code-style/no-try-in-services` stays on `*-service.ts` files only.
6. **The whole endpoint folder stays private (ADR-0019 rule 6),** including `__test__/` and the utils folders. Files in one endpoint folder may import each other, and no other endpoint may import any of them.
7. **Nobody creates an empty utils folder.** An endpoint gets one when it has a helper for it.

## What this replaces

- **ADR-0019 rule 2,** "code and tests live next to their one user", for tests inside an endpoint folder. Tests that span an area's endpoints already sit in the area's `__test__/` (ADR-0021).
- **ADR-0021 rule 6,** "a module's tests sit beside its files". A later pull request moves module tests into a `__test__/` folder too. Until then no lint rule covers `modules/`.

## Rollout

The rules check only the areas already moved. `areasNotYetMoved` in `packages/eslint-config/src/configs/api-layers.ts` lists the others. Each later pull request moves some areas with `git mv` and deletes their names from the list, and the last one deletes the list. `roles` and `departments` moved first. The rule against importing another layer's utils folder is on everywhere. Tests in `modules/`, `contracts/`, `dev-seed/`, `ready-made-venue/`, `dev-tools/` and `lib/` move in a later pull request, and their rule turns on then.

## Considered Options

- **Keep tests beside the code and sort them by name:** no move. But the main files stay buried, and the editor sorts `draft-prompt.ts` between them. Rejected.
- **One `utils/` folder per endpoint:** fewer folders. But a reader cannot tell which layer a helper is for, and nothing can lint that a controller does not reach a service's helper. Rejected.
- **Helpers beside the four files, named for their layer:** no new folders. But `draft` would still have nine files at its top level. Rejected.
- **Shared utils folders per area:** helpers two endpoints use. That is what `modules/` is for (ADR-0021). Rejected.
