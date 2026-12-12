# apps/web puts each item in its own folder, inside a kind folder

ADR-0017 put a component's private parts in a **sibling folder** named after it: `special-day-dialog.tsx` next to `special-day-dialog/`. In review (#437) the file and its folder didn't sit next to each other: in an editor's tree, every folder sorts above every file, so a long feature folder showed the private folders far from the files that own them. Now each item has one folder that holds its main file, its tests and its private parts, and a feature groups its items by kind (#438). This replaces ADR-0017 for `apps/web`; ADR-0019 replaces it for `apps/api`.

```
apps/web/src/features/special-days/
  components/
    special-days-card/
      special-days-card.tsx          public: a route uses it
      special-days-card.test.tsx
      special-day-row/
        special-day-row.tsx          private to special-days-card
    add-special-day-dialog/
      add-special-day-dialog.tsx     public: two items use it; a dialog is a component named …-dialog
    special-day-form/
      special-day-form.tsx           public: two dialogs use it
      use-special-day-form.ts        private to special-day-form
      date-field/
        date-field.tsx               private to special-day-form
  hooks/
    use-special-days-of-week/
      use-special-days-of-week.ts    public: another feature uses it
  queries/
    special-day-queries/
      special-day-queries.ts         public: many items use it; mutations live in queries/ too
  utils/
    special-day-text/
      special-day-text.ts            public: two items use it
  schemas/
    special-day-schema/
      special-day-schema.ts          public: two items use it
```

## The rules

- **Kind folders.** A feature's files sit in `components/`, `hooks/`, `queries/` (mutations too), `utils/` or `schemas/`. A kind folder appears once the feature has an item of that kind. There's no `dialogs/` folder: a dialog is a component named `…-dialog`.
- **One folder per item.** Every file sits in an item folder whose main file has the folder's name: `<kind>/<item>/<item>.ts(x)` in a feature, `components/<item>/<item>.tsx` and `lib/<item>/<item>.ts` app-wide. There's no `index.ts`: ADR-0008 bans barrels. `code-style/item-folders` checks this in web `features/`, `components/` and `lib/`.
- **An item's main file in a kind folder is public.** The same feature and every other feature may import it, as ADR-0008 allows.
- **Everything else in an item folder is private to its main file,** at every level. A file in `special-day-form/` may be imported only by the files in `special-day-form/`, and a folder inside it, such as `date-field/`, is an item of its own: its main file is open to `special-day-form/`, and the rest of `date-field/` only to `date-field/`. `code-style/private-children` checks `./`, `../` and `@/` imports, re-exports and `import()`.
- **An item sits in its kind folder only while it's shared.** An item stays at `features/<feature>/<kind>/<item>/` (or app-wide `components/<item>/` and `lib/<item>/`) only when two or more items in its feature (or app-wide) use it, a route or `main.tsx` uses it, or another feature does. Otherwise it moves inside the folder of the one item that uses it, deep enough to hold every file that imports it, still in its own `<item>/<item>.ts(x)` folder and now private there. This applies all the way down: `ask-events` sits inside the `ask-about-this-week` hook, which sits inside `ask-about-this-week-panel`, which sits inside `rota-page`. Queries and mutations follow the same rule, so `delete-shift-mutation` lives inside `delete-shift-dialog`. `apps/web/__test__/item-placement.test.ts` reports an item in a kind folder that none of these keeps there.
- **Tests sit next to the file they cover,** inside its item folder. Playwright's `e2e/` is unchanged.
- **One component per `.tsx` file, and no hooks in `.tsx` files** (`code-style/one-component-per-file` and `code-style/no-hooks-in-tsx`), as ADR-0017 set them. A file of queries or mutations may still hold several hooks.
- **Plain helpers** (Zod schemas, pure functions, constants) stay in the item's main file while only it uses them, and move to a private file in its folder once its private parts share them.

Everything the shadcn CLI writes lives in `src/shadcn/` (`shadcn/components/ui/`, `shadcn/lib/utils.ts`), where `components.json` points every CLI alias. It belongs to the CLI, is never edited by hand, and sits outside these rules. `routes/` and `i18n/` are unchanged.

## Rollout

The move was one PR of renames, so the codebase was never half moved. Every file kept its name. ADR-0017's sibling folders became the private parts of their item folders, and each item that only one other item used moved inside that item's folder. The let-off lists (`filesLetOffOneComponentPerFile` and `filesLetOffNoHooksInTsx` in `packages/eslint-config/src/let-off/files-let-off.ts`) name the same files at their new paths, and still only shrink.

## Considered Options

- **Keep ADR-0017's sibling folders:** no move. But the file and its folder drift apart in the editor's tree, which is what review tripped over. Rejected.
- **Item folders without kind folders (`features/special-days/special-days-card/`):** one level less. But a feature mixes its components, queries and helpers in one long list, and nothing says which is which. Rejected.
- **`index.ts` in each item folder:** shorter import paths. But barrels are banned (ADR-0008), and they hide which file an import reaches. Rejected.
- **A `dialogs/` kind:** dialogs are easy to find. But a dialog is a component, and a separate kind would make "is this a dialog?" a filing question. Rejected.
