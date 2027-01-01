# Building UI

For anyone building or reviewing a component in `apps/web`. These are the main ideas, so also read the pages your change touches:

| Changing | Also read |
|---|---|
| A button, list, accordion, card or form field | [Parts](building-ui/parts.md) |
| A dialog, side sheet, confirmation or warning, or anything that differs on a phone | [Dialogs and phones](building-ui/dialogs.md) |
| A `className`, colour or size | [Looks](building-ui/looks.md) |
| A query, mutation, route or error message | [Data](building-ui/data.md) |

## Where files go

Code is grouped by glossary term into feature folders, `apps/web/src/features/<feature>/` (ADR-0008). App-wide code with no glossary concept goes in `components/` or `lib/`, which never import from `features/`. Route config goes in `routes/`, and nothing imports from it.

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

## Splitting a component

A `.tsx` file holds one component and no hooks. Each item has its own folder, in a folder for its kind (ADR-0018):

```
features/special-days/
  components/                        also hooks/, queries/ (mutations too), utils/, schemas/
    edit-special-day-form/
      edit-special-day-form.tsx      public: two dialogs and the phone page use it
      use-edit-special-day-form.ts   private to edit-special-day-form
      year-field/year-field.tsx      private to edit-special-day-form
```

- **An item's main file is public.** The rest of its folder is private to it.
- **Another feature** imports that main file directly, with no barrel file.
- **An item only one other item uses** moves inside that item's folder. So `skipped-shifts` sits inside `draft-with-ai-panel`.
- **A test** sits next to its file and goes through the main file. Test a private part alone only when you can't reach it from outside.
- **A dialog is a component,** so there's no `dialogs/` folder. App-wide `components/` and `lib/` have no kind folders.

## Composing instead of wrapping

Don't wrap shadcn components only to save markup. Instead of a `TextField` with `label` and `inputProps`, compose `Field`, `FieldLabel`, `Input` and `FieldError` where you use them. Every prop stays available, `ref` included.

Wrap only when the wrapper makes the decisions, as a password field sets its own show button and `autoComplete`. If one form needs a different label, compose `Field` there instead of adding a prop.

### Product components

A product component composes parts into a product concept, such as a delete dialog. Name it for what it does. One that names a glossary concept goes in that feature's folder, and any other in `components/`.

Give it a closed API. Its props say what is being deleted and what happens on confirm, and it chooses the parts, layout and Radix options itself.

Don't pass Radix props through under generic names (`side`, `disabled`, `onValueChange`). A consumer that needs those uses the shadcn components directly.

An atom is the exception: a styled element that is still that element. `DayHeadButton` takes all of `ComponentProps<'button'>`.

## Customising a component

Use the first option that works:

1. **The theme**, the design tokens in `apps/web/src/index.css`.
2. **`className` where it is used**, such as a width in one layout. A [brick](building-ui/parts.md#bricks) takes none, so give it a named prop.
3. **Composition**, from the component's parts where it is needed.
4. **Our own component**, a product component that uses the shadcn one, as `components/field-error/field-error.tsx` does.

`src/shadcn/` belongs to the shadcn CLI. Add parts with `pnpm dlx shadcn@latest add <name>` from `apps/web`, and never edit them by hand. CI fails a pull request that changes one, unless it upgrades with the CLI and has the `shadcn-upgrade` label.

A composition shadcn only documents, such as Date Picker, is a product component too.
