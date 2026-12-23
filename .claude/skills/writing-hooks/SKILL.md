---
name: writing-hooks
description: Shape and place a React hook in apps/web, one concern per hook. Use when writing or changing a hook, or a component that holds state, effects, handlers, queries or mutations.
---

# Writing hooks

A component keeps its markup and calls one exported hook for its logic. When it has more than a line or two of state, effects, handlers, queries or mutations before its `return`, move them into that hook, whether or not the component uses a custom hook today.

A hook reads like a table of contents: one exported hook that composes small, named concern hooks, with the React-free logic in plain functions beside it. The rules of React, ADR-0004 (no `useMemo`, `useCallback` or `React.memo` by default) and ADR-0018 (placement) still apply; this skill adds the shape.

## Steps

1. **Plan the concerns.** Before writing code, list every concern the logic holds, one line each: what it owns (a `useState`, a query, a mutation, a form controller) and the handlers that act on it. Values derived from props or data, with no state of their own, are not concerns: list them as plain functions. Done when every line of the logic belongs to exactly one concern or one plain function. Put the list in the PR body.
2. **Look for it elsewhere.** For each concern and plain function, search `apps/web/src` for the same logic: the same translation key, the same filter or sort, the same mutation and follow-up. When it exists, share it (a plain function, or the existing hook) and name both users in the PR. Done when each item on the plan is marked new or shared.
3. **Write the plain functions** first. Test them per the testing rule in `.claude/skills/scenario-tests/SKILL.md` (Rota Ready specifics).
4. **Write one hook per concern**, named for what it does (`useGiveRole`, `useNewRoleDialog`, not `useRoleStuff`), private and unexported, above the exported hook in the same `.ts` file. A one-line wrapper around a single built-in hook stays inline in the exported hook.
5. **Write the exported hook** as the composition: it calls the concern hooks and plain functions, wires them together (a change handler that routes between concerns lives here), and returns only what the component renders. The component keeps its markup and calls only this hook.
6. **Place it** (below). Done when `pnpm exec eslint <changed folders>` and `pnpm --filter web exec vitest run __test__/item-placement.test.ts` pass.

## Where hooks live

- **Same file first.** Concern hooks stay private in the main hook's file. One moves to its own `<item>/<item>.ts` folder inside the main hook's folder when it needs its own tests, another item uses it, or the file passes about 120 lines.
- **Promotion follows ADR-0018.** A hook starts inside the folder of the one item that uses it. It moves up to the feature's `hooks/<item>/` once two items in the feature use it, and to app-wide `lib/<item>/` once another feature does (`lib/use-focus-on-mount` is one). It moves back down when its users drop to one.
- **Generic hooks** (debounce, media query, local storage) follow the same path: they start where they're used. Before writing one, check whether a package already in `apps/web/package.json` provides it; ask the Owner before adding a dependency for it.

## Worked example

`useShiftFields` (`features/rota/components/rota-page/rota-grid/shift-fields/use-shift-fields.ts`) has three concerns and two plain functions:

| Item | Kind | Owns |
|---|---|---|
| `useRoleChoices` | concern hook | the chosen Staff Member (`useWatch`), the Venue's Roles query, `shiftRoleOptions` |
| `useGiveRole` | concern hook | the add-row mutation, then choosing the given Role |
| `useNewRoleDialog` | concern hook | the dialog's open state, cancel, and choosing the added Role |
| `shiftRoleOptions` | plain function | which Roles to offer and which to give |
| `roleLabel` (`features/staff-members/utils/role-label`) | plain function, shared with `use-role-picker` | the "(usual)" label |

`useShiftFields` calls the three, and its `onRoleChange` routes a choice to the right one.
