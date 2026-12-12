# Private child folders and one component per file

This ADR no longer covers either app. For `apps/web`, ADR-0018's item folders replace the sibling folders below (#438); for `apps/api`, ADR-0019's private endpoint folders do (#442).

`manage-roles-dialog.tsx` grew to eight components and `special-day-dialog.tsx` to sixteen, all private to their file (#249, #376). Keeping them private was right, but one long file was hard to read and review. Now a component's private parts move into a **sibling folder** named after it, and ESLint keeps that folder private (#251):

```
features/special-days/
├── special-day-dialog.tsx            the owner: what the rest of the app imports
└── special-day-dialog/               private to special-day-dialog.tsx
    ├── date-field.tsx
    ├── note-field.tsx
    └── use-special-day-form.ts
```

The owner's import path doesn't change. A folder appears only when there is something private to put in it. This replaces ADR-0008's "Feature folders are flat… Subfolders are added only when a feature gets hard to scan": every folder below a feature folder is now a private child folder. `apps/api` feature folders (ADR-0010) follow the same rule.

## The rules

- **A private folder opens only to its owner.** A file in `…/x/` may be imported by its owner, `…/x.tsx` or `…/x.ts`, and by the files inside `…/x/`. Everything else is an error: other files in the feature, other features, routes, tests outside the folder, and a grandchild reached from outside its parent. `code-style/private-children` checks `./`, `@/` and `#src/` imports into `apps/web/src/features/`, `apps/web/src/components/` (leaving out shadcn's `components/ui/`) and `apps/api/src/features/`, the same way at every level.
- **One component per file** in web `features/` and `components/` (`code-style/one-component-per-file`). A component is a PascalCase function that renders JSX. `components/ui/` (shadcn), `routes/` (ADR-0008 already limits them) and tests are left out.
- **A `.tsx` file defines no hooks** (`code-style/no-hooks-in-tsx`), in the same files. Hooks live in `.ts` files, a private one in the owner's folder. A file of queries or mutations may still hold several hooks.
- **Plain helpers** (Zod schemas, pure functions, constants) stay in the component's file while only it uses them, and move to a private file once its children share them.
- **Tests go through the owner**, as the scenario-tests skill says. A child gets its own test file, in its folder, only when its logic can't be reached sensibly from outside.

## Rollout

All three rules are errors. The files that broke a rule when it landed are let off by name, one list per rule (`filesLetOffOneComponentPerFile` and `filesLetOffNoHooksInTsx` in `packages/eslint-config/src/let-off/files-let-off.ts`), because ADR-0011 rules out `eslint-disable` comments. One list per rule keeps a file let off one rule from quietly breaking the other. The lists only shrink: `files-let-off.test.ts` fails while a listed file no longer breaks its rule, or when a list gets longer, so a fixed file leaves its list in the same PR. Clean-up tickets #424–#430 split the files. The one exception is draft PR #382 (Draft with AI), which may add its own files to the lists because it may be thrown away, raising the cap in `files-let-off.test.ts` to match; if it is rebuilt properly, those entries go.

## Considered Options

- **Keep feature folders flat and accept long files:** no new rules. But a sixteen-component file is hard to review, and splitting it into flat siblings would make each private child importable from anywhere. Rejected.
- **A child folder holding the owner too (`special-day-dialog/index.tsx`):** keeps a component in one place. But it needs barrel files, which ADR-0008 rules out, and every owner's import path would change. Rejected.
- **`react/no-multi-comp` from `eslint-plugin-react`:** a ready-made rule. But it adds a plugin for one rule, and we already keep small rules in the local `code-style` plugin. Rejected.
- **`eslint-disable` comments for today's files:** the usual way. But ADR-0011 bans comments and `noInlineConfig` is on, and a named list is easier to shrink and review. Rejected.
