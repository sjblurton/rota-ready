# Building UI

For anyone building or reviewing a component in `apps/web`: where its files go, how to compose and restyle it, and how errors show. Some subjects have their own page, so also read the ones your change touches:

| Changing | Also read |
|---|---|
| A dialog, side sheet, confirmation or warning, or anything that differs on a phone | [Dialogs and phones](building-ui/dialogs.md) |
| A `className`, colour or size | [Looks](building-ui/looks.md) |
| A query, a mutation or what a route loads | [Data](building-ui/data.md) |

## Where files go

Code is grouped by glossary term into feature folders, `apps/web/src/features/<feature>/` (ADR-0008). App-wide code with no glossary concept goes in `components/` or `lib/`, and `routes/` holds route config. Nothing in `components/` or `lib/` imports from `features/`, and nothing imports from `routes/`.

| Feature folder | Glossary terms and screens |
|---|---|
| `venues` | Venue, Venue Member, Owner, Member Role |
| `managers` | Manager, Manager Invite, Department Access |
| `operator` | Operator |
| `departments` | Department, and its Roles |
| `staff-members` | Staff Member, Role, Archive |
| `opening-hours`, `special-days`, `bank-holidays` | Opening Hours, Special Day, Bank Holiday |
| `unavailable-dates`, `unavailable-every-week` | Unavailable |
| `rota` | Week, Rota, Shift, Overnight Shift, Draft, Published, Publish, Copy Last Week, Changed Shift, Removed Shift, Send Updates |
| `shift-needs` | Shift Need |
| `staff-links` | the Staff Link page, Shift Response, Cover Request |
| `plans` | Plan, Free, Pro and the landing page that shows them |
| `help`, `users` | help pages; logging in, signing up and the header |

- **shadcn components** live in `src/shadcn/`, which belongs to the CLI: add them with `pnpm dlx shadcn@latest add <name>` from `apps/web`, never by hand. To make one behave differently, compose it in a product component, as `components/field-error/field-error.tsx` does.
- **shadcn recipes.** A composition shadcn only documents, such as Date Picker, Combobox or Data Table, is a product component too. `components/date-picker/date-picker.tsx` is the example.
- **Product components** compose shadcn components into a product concept, such as a delete dialog. Name each one for what it does. If it names a glossary concept, it goes in that feature's folder, however many features use it. If it doesn't, it goes in `components/`.

## Splitting a component

A `.tsx` file holds one component and no hooks, and each item has its own folder, in a folder for its kind (ADR-0018):

```
features/special-days/
  components/                        also hooks/, queries/ (mutations too), utils/, schemas/
    special-day-form/
      special-day-form.tsx           public: two dialogs use it
      use-special-day-form.ts        private to special-day-form
      date-field/date-field.tsx      private to special-day-form
```

- **Kind folders.** A dialog is a component, so there's no `dialogs/`. App-wide `components/` and `lib/` skip the kind folder: `components/page-loading/page-loading.tsx`.
- **An item's main file is public; the rest of its folder is private to it.** A feature imports another feature's item from its main file, with no barrel file.
- **An item sits in its kind folder only while it's shared.** An item stays at `features/<feature>/<kind>/<item>/` only when two or more items in its feature use it, a route or `main.tsx` uses it, or another feature does. App-wide `components/<item>/` and `lib/<item>/` follow the same rule, counting users across the app in place of the feature. Otherwise it moves inside the folder of the one item that uses it, deep enough to hold every file that imports it, still in its own `<item>/<item>.ts(x)` folder and now private there. This applies all the way down: `skipped-shifts` sits inside `draft-with-ai-panel`, which sits inside `draft-with-ai`, which sits inside `rota-page`. Queries and mutations follow the same rule, so `delete-shift-mutation` lives inside `delete-shift-dialog`. `apps/web/__test__/item-placement.test.ts` reports an item in a kind folder that none of these keeps there.
- **Tests go through the main file.** A test sits next to the file it covers, in its item folder. Give a private part its own test, next to it, only when its logic can't be reached sensibly from outside.

## Product components

Give a product component a closed API. Its props describe the product concept, such as what is being deleted and what happens on confirm. The component decides everything else itself: which shadcn components to use, how to lay them out and which Radix options to set.

Don't write a wrapper whose props pass Radix props straight through, renamed to look generic (`side`, `disabled`, `onValueChange`). A consumer that needs that level of control uses the shadcn components directly.

An atom is the exception. It is a styled element that is still that element, such as `DayHeadButton`, so it takes all of `ComponentProps<'button'>`.

## Composing instead of wrapping

Don't wrap shadcn components only to save markup. In place of a `TextField` with `label`, `error` and `inputProps`, compose `Field`, `FieldLabel`, `Input` and `FieldError` where they are used, so every prop is available, including `ref`. If the same field is repeated across forms, wrap it so the wrapper makes the decisions, as a password field sets its show and hide button and its `autoComplete`. If one form needs a different label or a description, compose `Field` there instead of adding a prop.

A field that can show an error sets `aria-invalid` and names the error's `id` in `aria-describedby`, and its `FieldError` takes that `id`.

Validation belongs to the form's Zod schema through React Hook Form (ADR-0007), so a field never sets `required`, `maxLength` or its own checks.

Connect a native field (`Input`, `Textarea`, `NativeSelect`) with `register`, as above. Use `useController` only for a component that isn't a native field, such as shadcn's `Checkbox` or the `RolePicker` popover, or for a `NativeSelect` whose options depend on another field. `register` writes the value straight to the DOM, so setting a value before React has rendered its `<option>` leaves the select showing the wrong choice. The usual Role select in `staff-member-roles-form.tsx` is that case. Its options are the ticked Roles.

To focus a field when a form opens, call `useFocusOnMount(form.setFocus, 'name')` from `lib/use-focus-on-mount/use-focus-on-mount.ts`. For a field connected with `useController`, pass `field.ref` to the element so `setFocus` can reach it.

## Bricks

A brick is our own version of a shadcn part we restyle, in its own folder under `components/`, imported from there with no barrel file. It takes its part's props except `className` and any the brick decides itself, so a second look is a named prop on the brick (ADR-0028). Lint fails an import from shadcn of a part that has a brick, except the `Field` parts until #1062 and the `Card` parts until #1538.

## List rows

A row with a title, details and an action uses the `Item` parts, not a hand-built `<li>` with flex classes. `ItemGroup` has `role="list"`, so give each `Item` `role="listitem"` and the group an `aria-label`. A list that is only text, such as a tick list, or a row that expands into a form, stays a plain list.

A phone list is edge to edge with a line between rows: `ItemGroup`'s `layout="page-rows"` (`top-page-rows` when it starts the page), each row an `Item` with `layout="page-row"` holding a `PageRowButton`. `layout="ruled"`, on both `ItemGroup` and `Item`, is a sheet's list.

## Accordions

`Accordion`, `AccordionItem`, `AccordionTrigger` and `AccordionContent` are bricks, each from its own folder in `components/`. `Accordion`'s `layout` is `framed` (one box round the sections), `cards` or `page-rows` (edge to edge on a phone). `AccordionItem`'s `look` covers `card`, `page-row` and the Rota's `warning-line`, `needs-cover-line`, `warning-box` and `box`. `AccordionTrigger`'s covers a Staff Member's `section`, the three form summaries (`summary`, `spaced-summary`, `tall-summary`) and the Rota's `line`, which hides the chevron, and `box`, a one-line row that keeps it. `AccordionContent`'s is `section`, `fields` or `close-fields`. Lint fails an import of these names from shadcn's `accordion`, and a `className` on one of the bricks.

`AccordionContent` always sets `h-auto`. shadcn gives the content's inner box the height Radix measured, so anything that grows after the section opens, or is measured wrongly, is cut off, and Playwright still counts a cut-off field as visible.

## Cards

`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent` and `CardFooter` are bricks, each from its own folder in `components/`. `Card`, `CardTitle` and `CardAction` each have a `look`, and `CardContent` and `CardFooter` a `layout`. The Draft with AI panel moves over, and lint starts to reject the shadcn imports, in #1538.

## Red buttons

A button that archives, deletes or removes something is a `DestructiveButton` (`components/destructive-button/`), so no caller writes the red classes. On a phone it is white with red text, the same as the red button in a yes-or-no question (`components/destructive-looks/`), and it stays red under a mouse pointer. On a computer it is shadcn's `destructive` button.

## Full-size buttons

A button that answers a page on its own, such as Log in or Try again, is a `FullSizeButton` (`components/full-size-button/`), 50 px high below the computer width. A **Try again** inside a dialog, a side sheet or one section of a page is a plain `Button`: only one that answers a whole page is full size. A dialog's footer sizes its own buttons, so use `Button` there.

## Field parts

The `Field` parts have bricks. Bank Holidays, Opening Hours, Shift Needs and Special Days use them; the other features move over in #1062. `FieldError` comes from `components/field-error/`.

## Showing errors

Each mutation handles its own errors in `onError` (ADR-0009). Put a code the form can fix on its field or on `root` with `setError`. Send everything else to a toast with `toastApiError(t, error)` from `lib/api-error-toast`. It shows nothing for an `ApiDownError`, because the banner is the one warning while the API is down, and lint rejects `toast.error(apiErrorMessage(t, error))` written by hand. Don't render a catch-all API error inside the form. `<Toaster />` is rendered once, in `components/app-shell/app-shell.tsx`.

When a route's data fails to load, its `errorComponent` replaces the page with `PageLoadError`, never a toast. Every route with a `loader` or a data-loading `beforeLoad` has one, or sits under a parent that has. `PageLoadError` shows the translated message and a **Try again** button that reloads the route. For `not_found`, where retrying won't help, it shows `NotFoundMessage` instead, with the message and a **Go to home** link. The root route's `notFoundComponent` shows the same `NotFoundMessage` for an unknown address. A route whose error replaces the whole page uses `FullPageLoadError`, which wraps it in a `<main>`; under a parent layout that already has one, it uses `PageLoadError` on its own. The signed-in layout's own error is `AuthenticatedPageLoadError`, which keeps the app header above the error, at the app's width.

When the API is down, `lib/api/api.ts` throws an `ApiDownError`, and `lib/api-status/api-status.ts` handles it. `ApiStatusAlert`, rendered once in `components/app-shell/app-shell.tsx`, shows the banner and checks `/api/health` until the API is back. Then it reloads every query and route. The banner floats at the bottom of the screen, over the page rather than in its flow, so nothing on the page moves when it shows or goes. A page whose data failed for that reason shows `PageLoadError`'s muted "This page will load when Rota Ready is back." line, never a red error, because the banner already warns the user. A page loaded while the API is down still shows the app header, through `AuthenticatedPageLoadError`, so the Owner can reach Help or log out. A mutation that fails because the API is down shows no toast, through `toastApiError`, and its form or dialog stays open with what the Owner typed, so they can save again once **Back online** shows. Before any of the app's code has run, `index.html` shows a plain spinner inside `#root`, which React replaces on its first render. While a page is loading, `PageLoading` says "taking longer than usual" after 5 seconds, until the page arrives, and no banner shows. Otherwise, such as during a slow save, a request still waiting after 5 seconds shows the same line as a banner that isn't red. The banner stays until no request has been in flight for 2 seconds, so a chain of slow requests doesn't make it flash. After 90 seconds with no answer, a request counts as down. Health checks get the same 90 seconds. Any successful answer clears the down banner. While the browser is offline, the banner says so and no health checks run until it's back online.

Show a success toast (`toast.success`) only when nothing on the page changes to show the result, such as an email being sent. When the page updates, that is the confirmation.

## Customising a component

Use the first option that works:

1. **The theme**, the design tokens in `apps/web/src/index.css`.
2. **`className` where it is used**, for anything contextual, such as a width in one layout. A brick takes none, so give it a named prop.
3. **Composition**, from the component's parts where it is needed.
4. **Our own component**, a product component in `components/` that uses the shadcn one.

Never edit a file in `src/shadcn/`: CI fails a pull request that changes one, unless it upgrades them with the CLI and carries the `shadcn-upgrade` label.
