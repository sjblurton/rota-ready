# apps/web puts each item in its own folder, inside a kind folder

ADR-0017 put a component's private parts in a **sibling folder** named after it: `special-day-dialog.tsx` next to `special-day-dialog/`. In review (#437) the file and its folder didn't sit next to each other: in an editor's tree, every folder sorts above every file, so a long feature folder showed the private folders far from the files that own them. Now each item has one folder that holds its main file, its tests and its private parts, and a feature groups its items by kind (#438). This replaces ADR-0017 for `apps/web`; `apps/api` keeps ADR-0017 until its own ADR replaces it there.

```
apps/web/src/features/special-days/
  components/
    special-days-card/
      special-days-card.tsx          public
      special-days-card.test.tsx
      special-day-row/
        special-day-row.tsx          private to special-days-card
    add-special-day-dialog/
      add-special-day-dialog.tsx     public; a dialog is a component named …-dialog
    special-day-form/
      special-day-form.tsx           public
      use-special-day-form.ts        private to special-day-form
      date-field/
        date-field.tsx               private to special-day-form
  hooks/
    use-special-days-of-week/
      use-special-days-of-week.ts    public
  queries/
    special-day-queries/
      special-day-queries.ts         public; mutations live in queries/ too
  utils/
    special-day-text/
      special-day-text.ts            public
  schemas/
    special-day-schema/
      special-day-schema.ts          public
```

## The rules

- **Kind folders.** A feature's files sit in `components/`, `hooks/`, `queries/` (mutations too), `utils/` or `schemas/`. A kind folder appears once the feature has an item of that kind. There's no `dialogs/` folder: a dialog is a component named `…-dialog`.
- **One folder per item.** Every file sits in an item folder whose main file has the folder's name: `<kind>/<item>/<item>.ts(x)` in a feature, `components/<item>/<item>.tsx` and `lib/<item>/<item>.ts` app-wide. There's no `index.ts`: ADR-0008 bans barrels. `code-style/item-folders` checks this in web `features/`, `components/` and `lib/`.
- **An item's main file is public.** The same feature and every other feature may import it, as ADR-0008 allows.
- **Everything else in an item folder is private to its main file,** at every level. A file in `special-day-form/` may be imported only by the files in `special-day-form/`, and a folder inside it, such as `date-field/`, is an item of its own: its main file is open to `special-day-form/`, and the rest of `date-field/` only to `date-field/`. `code-style/private-children` checks `./`, `../` and `@/` imports, re-exports and `import()`.
- **Tests sit next to the file they cover,** inside its item folder. Playwright's `e2e/` is unchanged.
- **One component per `.tsx` file, and no hooks in `.tsx` files** (`code-style/one-component-per-file` and `code-style/no-hooks-in-tsx`), as ADR-0017 set them. A file of queries or mutations may still hold several hooks.
- **Plain helpers** (Zod schemas, pure functions, constants) stay in the item's main file while only it uses them, and move to a private file in its folder once its private parts share them.

`components/ui/` is shadcn's, so it keeps the CLI's flat layout, and so does `lib/utils.ts`, which the shadcn components import as `@/lib/utils`. `routes/` and `i18n/` are unchanged.

## Rollout

The move was one PR of renames, so the codebase was never half moved. Every file kept its name and became a public item; ADR-0017's sibling folders became the private parts of their item folders. The let-off lists (`filesLetOffOneComponentPerFile` and `filesLetOffNoHooksInTsx` in `eslint.config.js`) name the same files at their new paths, and still only shrink.

## Considered Options

- **Keep ADR-0017's sibling folders:** no move. But the file and its folder drift apart in the editor's tree, which is what review tripped over. Rejected.
- **Item folders without kind folders (`features/special-days/special-days-card/`):** one level less. But a feature mixes its components, queries and helpers in one long list, and nothing says which is which. Rejected.
- **`index.ts` in each item folder:** shorter import paths. But barrels are banned (ADR-0008), and they hide which file an import reaches. Rejected.
- **A `dialogs/` kind:** dialogs are easy to find. But a dialog is a component, and a separate kind would make "is this a dialog?" a filing question. Rejected.
