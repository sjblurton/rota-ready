# Data

For anyone changing a query, mutation, route or error message: where server data is read and changed, and where errors show. Part of [Building UI](../building-ui.md).

Three rules keep server data in TanStack Query's cache and out of props and state. Where the calls sit follows `.claude/skills/writing-hooks/SKILL.md`: a single query or mutation call stays in the component, and a component with more, such as a mutation and the open state it closes, calls one exported hook.

**Read cached data through a hook that takes IDs.** A component that needs data its route has already loaded takes the IDs, or the Staff Link token, as props and reads the data itself with `useSuspenseQuery`, directly or through a feature hook such as `useRotaWeek`. The route still loads every query in its `loader`, so nothing fetches on mount. A route may read a query for its own layout, such as a heading or an empty state, but not only to pass the data down.

The exception is a list row handing its own object to a dialog or form for that row. The Staff page passes each `staffMember` into its edit form and its archive and Staff Link dialogs, because the row already has it.

**Put each mutation in a `use<Action>` hook in its feature.** The hook, such as `useArchiveStaffMember` or `useRenameVenue`, owns the request, the cache update and the error toast. The component, or its hook, only calls `mutate`. A form that puts API error codes on its fields passes its form into the hook, as `useAddStaffMember(venueId, { form, onSuccess })` does. Anything that is only the component's UI, such as closing a dialog or focusing a field, goes in an `onSuccess` option. Navigating to the result, as `useCreateVenue` does, stays in the hook, so the button stays disabled until the next page opens.

**Never copy query or mutation data into `useState`.** Read `query.data` or `mutation.data`, and call `mutation.reset()` to clear a result. `useState` is for UI state only, such as whether a dialog is open or which row is being edited.

## Showing errors

Each mutation handles its own errors in `onError`. The rest is in [ADR-0009](../adr/0009-where-errors-show.md).

- **The form can fix it:** put the code on its field or `root` with `setError`.
- **It can't:** `toastApiError(t, error)`, never a catch-all error in the form.
- **A route that loads data** needs an `errorComponent`, its own or a parent's, not a toast: `PageLoadError`, or `FullPageLoadError` if nothing wraps it in `<main>`.
- **The API being down** is handled app-wide: show no message of your own, and keep the form open with what was typed.
- **Success:** use `toast.success` only when nothing on the page shows the result.
