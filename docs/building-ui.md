# Building UI

The web app's components are based on [shadcn/ui](https://ui.shadcn.com) and built on [Radix](https://www.radix-ui.com). This page explains where files go, when to wrap components, and how to change how they look.

## Where files go

Code is grouped by glossary term into feature folders (ADR-0008). Inside each one, every item has its own folder, in a folder for its kind (ADR-0018):

```
apps/web/src/
├── components/            app-wide UI with no glossary concept
│   ├── app-shell/
│   │   ├── app-shell.tsx
│   │   └── api-status-alert/           private to app-shell: only it uses the alert
│   │       ├── api-status-alert.tsx
│   │       └── use-reload-on-recovery.ts
│   ├── not-found-message/
│   ├── page-load-error/
│   └── page-loading/
├── features/
│   ├── venues/            Venue, Venue Member, Owner, Member Role
│   │   ├── components/
│   │   │   ├── onboarding-page/
│   │   │   │   ├── onboarding-page.tsx
│   │   │   │   └── create-venue-form/create-venue-form.tsx   private to onboarding-page
│   │   │   ├── venue-settings-page/
│   │   │   │   ├── venue-settings-page.tsx
│   │   │   │   └── rename-venue-form/rename-venue-form.tsx   private to venue-settings-page
│   │   │   └── venue-name-field/venue-name-field.tsx         both forms use it
│   │   └── queries/
│   │       ├── venue-queries/venue-queries.ts
│   │       └── venue-mutations/venue-mutations.ts
│   ├── departments/       Department, and the Roles grouped under each
│   ├── staff-members/     Staff Member, Role, Archive
│   ├── opening-hours/     Opening Hours, and the usual week that shows them
│   ├── special-days/      Special Day
│   ├── bank-holidays/     Bank Holiday, and the Venue's part of the UK for them
│   ├── unavailable-dates/ Unavailable on dates, and the Unavailable column
│   │                      and summary that show both kinds
│   ├── unavailable-every-week/ Unavailable every week, on the Staff tab
│   ├── rota/              Week, Rota, Shift, Overnight Shift, Draft, Published,
│   │                      Publish, Copy Last Week, Changed Shift, Removed Shift,
│   │                      Send Updates
│   ├── shift-needs/       Shift Need
│   ├── staff-links/       the Staff Link page, Shift Response, Cover Request
│   ├── plans/             Plan, Free, Pro and the landing page that shows them
│   ├── help/              the help pages: a card per task, a page for each, and the link to it from each screen
│   └── users/             logging in, signing up, the current User and the header
├── i18n/                  translations, shared by every feature
├── lib/                   infrastructure: the API client, Supabase
├── routes/                route config and a wrapper that passes route data to a page
└── shadcn/                everything the shadcn CLI writes: components/ui/ and lib/utils.ts (cn)
```

- **shadcn components** live in `shadcn/components/ui/`. They are the basic pieces, such as a button, an input or a field. Add them with the shadcn CLI (`pnpm dlx shadcn@latest add <name>` from `apps/web`), never by hand. `components.json` points every CLI alias into `src/shadcn/`, so whatever the CLI writes lands there. `src/shadcn/` belongs to the CLI. Nobody edits it by hand. When a shadcn component needs to behave differently, build a product component (below) that composes it, as `components/field-error/field-error.tsx` does. Our layout rules (ADR-0018) don't apply to the folder, and ESLint skips it. `apps/web/tsconfig.ui.json` typechecks the shadcn components and turns off `exactOptionalPropertyTypes`, so they compile as the CLI writes them. App code sees them through that project's declarations and stays strict.
- **shadcn recipes.** A shadcn docs page that shows a composition with nothing to install, such as Date Picker, Combobox or Data Table, is a recipe. Build a recipe as a product component (below) from components the CLI added, and leave `src/shadcn/` as the CLI wrote it. `components/date-picker/date-picker.tsx` is the example. It composes `Popover`, `Button` and `Calendar`.
- **List rows.** A row with a title, details and an action uses shadcn's `Item` (`ItemGroup` for the list, `ItemTitle`, `ItemDescription`, `ItemActions`), not a hand-built `<li>` with flex classes. `ItemGroup` has `role="list"`, so give each `Item` `role="listitem"` and the group an `aria-label`. A list that is only text, such as a tick list, or a row that expands into a form, stays a plain list.
- **Product components** compose shadcn components into a product concept, such as a delete dialog or the application header. Name each one for what it does. If it names a glossary concept, it goes in that feature's folder, however many features use it. If it doesn't, it goes in `components/`.
- **Queries and mutations** go in the `queries/` folder of the feature they belong to, such as `queries/venue-queries/venue-queries.ts` and `queries/venue-mutations/venue-mutations.ts`. See [Reading and changing data](#reading-and-changing-data).
- **Routes** hold only their router config and, when the page needs route data, a small wrapper that reads it from `Route` and passes plain props to the page. The page itself, such as `RotaPage` in `features/rota/components/rota-page/rota-page.tsx`, lives in its feature and never imports `Route` (ADR-0008). The wrapper only reads from `Route`, with no `useForm`, `useMutation` or other logic.

Tests sit next to the file they cover, in its item folder. A feature can import any item's main file from another feature directly, without barrel files. ESLint stops `components/` and `lib/` importing from `features/`, and stops anything importing from `routes/`.

Give a product component a closed API. Its props describe the product concept, such as what is being deleted and what happens on confirm. The component decides everything else itself: which shadcn components to use, how to lay them out and which Radix options to set. Consumers can't change those choices through its props.

The thing to avoid is a wrapper whose props pass Radix props straight through, renamed to look generic (`side`, `disabled`, `onValueChange`). It looks reusable, but:

- **It never covers enough.** Each new consumer needs one more option, so the wrapper gains another prop, until it mirrors the component it wraps.
- **Every prop has to keep working.** When shadcn or Radix changes, the wrapper has to keep every passed-through prop working for every consumer.

If a consumer needs that level of control, it does not need a wrapper. Use the shadcn components directly.

```tsx
// Bad: a generic wrapper. Its props only make sense if you know the select inside, and the next consumer will need `open` or a custom item renderer.
type SharedSelectProps = {
  items: string[];
  disabled?: boolean;
  side?: 'top' | 'bottom';
  onValueChange?: (value: string) => void;
};
```

```tsx
// Good: named for its one use. The props describe the filter, and the component picks the select's settings.
type ShiftRoleFilterProps = {
  value: RoleId | null;
  onChange: (role: RoleId | null) => void;
};
```

```tsx
// Good: a closed API that describes the product concept. The dialog owns its trigger, the confirmation and the archive request.
type ArchiveStaffMemberDialogProps = {
  venueId: string;
  staffMember: StaffMember;
};
```

An atom is the exception, and an open API is right for it. An atom is a styled element that is still that element, such as `DayHeadButton` (`apps/web/src/features/rota/components/rota-page/rota-grid/day-head-button/day-head-button.tsx`). It is a button with the Rota's heading styling, so it takes all of `ComponentProps<'button'>` and spreads the rest onto the shadcn `Button`. Nothing in it describes a product concept, so there is nothing to close. A product component, such as the day sheet, still gets a closed API.

```tsx
// Good: an open API on an atom. It is a button with styling, so it keeps the button's whole API.
export function DayHeadButton({ className, ...buttonProps }: ComponentProps<'button'>) {
```

## Dialogs

ADR-0026 and ADR-0028 have the decisions and the alternatives we turned down. The aim: a component's props are its contract. What sits behind them, shadcn included, can change without callers changing.

Dialogs are the worked example of three layers. Other shadcn parts we reshape follow the same pattern.

1. **shadcn's parts.** Parts we don't change, such as `DialogTrigger` and `DialogClose`, are imported straight from `@/shadcn/components/ui/dialog`. An ESLint rule bans importing the names a brick replaces from there.
2. **Our bricks** replace only the parts we change, each in its own item folder under `components/` and imported from its own path, with no barrel file that re-exports them: `Dialog` (`components/dialog/`, closes on the phone's Back button through `useCloseOnBack`, which lives only in brick roots; a second Back reaches the leave guard), `DialogContent` (`components/dialog-content/`), `DialogBody` (`components/dialog-body/`), `DialogHeader` (`components/dialog-header/`), `DialogTitle` (`components/dialog-title/`), `DialogDescription` (`components/dialog-description/`), `DialogFooter` (`components/dialog-footer/`) and `DialogCancel` (`components/dialog-cancel/`). They are open to composition, so a product dialog arranges them as it needs. They carry the phone mock-up's look (`docs/mockups/phone/`) and switch between the phone and computer layouts, so no product dialog writes `max-sm:` classes. A part we don't change gets a brick only when we first need to change it.

   A brick takes every prop of its part except `className`, and lint rejects `className` on a brick (ADR-0028). A second look is a named prop: `DialogContent`'s `size`, `DialogBody`'s `gap` and `align`, and `DialogFooter`'s `layout` (`columns` for the day sheet's buttons).
3. **Product dialogs** have closed APIs (see above) and are composed from the bricks. Import each brick from its own folder, and the parts we haven't replaced from `@/shadcn/components/ui/dialog`.

**Nothing jumps.** A message that appears shouldn't move what you just pressed, though a button at the bottom of a dialog can still move down. So on a computer a dialog opens at the top of the screen, grows down and scrolls inside once it reaches the bottom. It isn't stretched to full height. `computerBox` (`lib/computer-box/`) does this for `DialogContent` and the global confirm, and a new kind of dialog takes it too. Inside a dialog or a page, put a message below the control that brings it. A dialog scrolled to its end is pulled back when a message goes, so Add a Shift and Edit Shift put their fields in `KeepsItsHeight` (`features/rota/components/rota-page/rota-grid/keeps-its-height/`). It holds the tallest they have been at their present width, and measures again when the width changes. Their scrolling box keeps room for its scrollbar, so one appearing doesn't change the width.

**Warnings take one line.** One warning that fits on the line shows its own words, with nothing to open. One that is too long shows a short title, and opens to show the rest. Two or more show the number, such as "2 warnings", and open to show them all, so another warning changes the number and moves nothing. The line starts folded. `FoldedWarnings` (`features/rota/components/rota-page/folded-warnings/`) does this: give it the title or the number as `label`, and what it opens to show as `children`. When there is just one warning, also give it `only`: its `words`, which are measured to see whether they fit, and the `line` to show when they do, such as the sentence or a link. The caller adds its own visually hidden `role="status"` that stays on the page, outside the line, and screen readers read it out when its text changes. The examples are the Rota on a computer, and Add a Shift and Edit Shift, which use `ShiftWarningsLine` (`features/rota/components/rota-page/rota-grid/shift-warnings-line/`). Those two put the line in the pinned area just above the buttons (`DialogFooterLine`, in `components/dialog-footer-line/`, first in `DialogFooter`), so it is seen without scrolling. Its room is kept when there is no warning, so one coming or going moves no field or button, and the list opens upwards, over the form. Their other notices go below **Notes**. The phone's Rota still folds a single warning, so you tap to read it.

**Side sheet.** On a computer, a panel the Owner reads while still using the page, such as the Staff Member panel or the day sheet, is a side sheet (ADR-0026, decision 9). Its bricks compose shadcn's Sheet: `SideSheet` (`components/side-sheet/`), `SideSheetContent` (`components/side-sheet-content/`), `SideSheetBody` (`components/side-sheet-body/`), which scrolls, and `SideSheetFooter` (`components/side-sheet-footer/`), which stays at the bottom and puts its buttons in two columns. `SheetHeader` (`components/sheet-header/`) leaves room for the ✕ and `SheetDescription` (`components/sheet-description/`) wraps long words. `SheetTitle` and `SheetTrigger` come from shadcn. Put `SheetHeader`, then `SideSheetBody`, then a `SideSheetFooter` if there are buttons, in the content, with `SheetTrigger` beside it. `SideSheet` takes `sheetId`, `open` and `onOpenChange`, all from `useSideSheet` (`lib/side-sheets/`), so only one sheet is open. `AppShell` provides `SideSheetsContext` for the whole app, so any page can compose a side sheet. It is for a computer only, so the product component picks between it and `Dialog` with `usePhoneLayout`. `useSideSheet` holds the open state at every width. A question or a form to finish stays a `Dialog`.

**Saving.** A form can't be closed while it saves (ADR-0026, decision 11). Put `useUnsavedChangesRef({ hasChanges, isSaving })` on the `<form>` element, also on a form with nothing to ask about (`hasChanges: false`). Its Cancel is a `DialogCancel`, never a plain button in a `DialogClose`. `DialogContent` then disables its arrow or ✕ and `DialogCancel`, and ignores Escape, the phone's Back and a click outside, until the save answers or fails. A Cancel that isn't a `DialogCancel` takes `disabled` itself. A form shown in the page rather than a dialog, with something that can close it, wraps that part in `HoldOpen` with `useHoldOpen`, and disables those buttons.

**Phone layout.** `usePhoneLayout` switches 250 ms after the window crosses 1024 px, but keeps the old layout while a dialog, sheet or `[data-holds-layout]` element is on the page, so turning a tablet can't unmount an open form and lose what was typed. The root element reports the layout on screen in `data-layout` (`phone` or `computer`), and has `data-layout-held` while a switch waits. A journey resizes with `resizeWindow` (`apps/web/e2e/resize-window.ts`), which waits for one of the two, and ESLint refuses a raw `setViewportSize`. With a dialog open it returns once the switch is held, so after closing the dialog, wait for the new layout with a retrying `expect`.

**Phone check.** Every screen and dialog has a line in `apps/web/e2e/phone-fit/`, so add one with a new screen. It opens each at 360 and 390 px and fails when the page is wider than the phone, a control is off the screen or a main button is under 44 px high.

**Open state.** A dialog with one opener owns its open state, so its parent never sees `open`. Don't write a component that only holds a dialog's open state, as `PhoneShift` did for `EditShiftDialog`. Dialogs don't use URL search params.

**Triggers.** A dialog with one fixed button renders that button itself. A dialog opened from content the caller chooses takes that content as children and wraps it in the trigger:

```tsx
// Good: the dialog owns its button and its open state.
<ArchiveStaffMemberDialog venueId={venueId} staffMember={staffMember} />
```

```tsx
// Good: the caller chooses what opens it, as children.
<EditShiftDialog shift={shift}>
  <ShiftChip shift={shift} />
</EditShiftDialog>
```

```tsx
// Bad: the parent holds `open` so a dialog can sit away from its button.
<EditShiftDialog open={open} onOpenChange={setOpen} shift={shift} />
```

**Footer.** `DialogFooter` and `DialogMoreActions` have no slot props. Compose shadcn `Button`s inside them. The `main`, `second`, `more`, `openers`, `mainOpener` and `isBesideFields` props, and `ActionButton`, are gone.

**Shared layouts take a render prop named for the cell.** When a layout is shared and each repeated cell needs something different, it takes a render prop that receives only the data and draws a plain version when none is passed. `PhoneGridTable` takes `renderDayHead(day)`, and the screen that wants a button on each day heading passes one. The layout never learns what the screen does with the day.

```tsx
<PhoneGridTable
  days={days}
  renderDayHead={(day) => <DayHeadButton day={day} />}
/>
```

**Confirming something.** Use the global confirm, not a dialog of your own, for a question that needs a yes or a no. Archive (a Staff Member, and a Department from its page on a phone), Merge a Role, Make a new link, Remove from Rota, Delete Shift, Shift changed and Leave without saving use it. Call `askToConfirm` from `components/confirm-dialog/confirm-dialog.tsx`. Behind it is one Zustand store, with its provider in the root route, built on the AlertDialog brick. Zustand holds only confirmations. Everything else keeps using TanStack Query and `useState`.

Its props are text only: a title, a consequence, optional `lines: string[]` (one line shows as a sentence, more than one as a bulleted list), a confirm label, a `kind` and, for `confirm` and `destructive` (the red button), an async `onConfirm`. Pass no React nodes. It also takes an `actionKey` naming the action and what it acts on, such as `archive-staff-member:<id>`: asking again while that action is still running shows it as running, so it can't be sent twice. A request whose opener may be gone by the time it closes can name `focusIfOpenerGone`. While `onConfirm` runs, Confirm spins and is disabled, and Cancel becomes Close. If the Owner waits, success closes the dialog and a failure shows inside it. If the Owner closes it, a failure shows as a toast that stays until it is dismissed and offers Try again. Focus returns to whatever was focused when the dialog opened. A mutation asked about this way has no `onError` toast, because the confirm shows the failure: pass `mutateAsync` as `onConfirm`. An API that is down shows no message in the dialog, only the banner. Shift changed only tells the Owner something, so it passes `kind: 'notice'` with a plain `onOk`: one button, and Escape or Back runs `onOk` too.

On a phone the question box has the mock-up's look: the title and text on the left, the page behind dimmed, and Cancel and Confirm side by side at 50 px (`AlertDialogFooter layout="question"`). When the two labels can't each fit on one line beside the other, as with large text, Confirm moves under Cancel. A new question needs nothing extra for this.

A dialog that is more than a question, such as Publish and Send Updates, is a product dialog on the bricks. Those two keep `role="alertdialog"` and don't close on a click outside. They can't be left while they send: the back arrow or ✕, Cancel (`DialogContent`'s `closeDisabled`), Escape and the phone's Back button do nothing until the answer arrives, and the main button says it is sending. The result then shows in the same dialog, and a failure leaves the question open.

The dialog bricks are built, and `AlertDialog` is the global confirm's own (`components/confirm-dialog/alert-dialog/`). `Dialog` keeps its own open state unless you pass `open`. `DialogContent` takes a `size` (`normal`, `wide`, `widest`, for computers only) and draws the way out itself: a ✕ on a computer, and on a phone, where it fills the screen, a back arrow named "Back" at the top left (ADR-0026, decision 10); put `DialogHeader`, then a `DialogBody` for the fields and a `DialogFooter` for the buttons, inside it. On a phone the footer gives the first button one share of the width and the last button two. A Cancel that only goes back is a `DialogCancel`, which draws nothing on a phone; wrap it in `DialogClose` or give it `onClick`. A confirm question keeps its Cancel and has no arrow. `NewStaffMemberRowDialog` is the first dialog on them. `DialogMoreActions` arrives with the first dialog that needs it. `no-restricted-imports` fails an import of `Dialog`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader` or `DialogTitle` from shadcn's `dialog`, of `Sheet`, `SheetContent`, `SheetDescription`, `SheetFooter` or `SheetHeader` from shadcn's `sheet`, and of `AlertDialog` from shadcn's `alert-dialog`, anywhere but the bricks.

**Back button.** The phone's Back button closes the topmost open dialog, whatever kind, and stays on the page (`lib/close-on-back/close-on-back.ts`: TanStack Router's `useBlocker` answers Back by sending Escape), so a dialog needs no history code of its own. This needs an earlier page of the app in the tab: on the first page in the tab (a Staff Link opened from a text) Back leaves the page, as it does without a dialog. Adding a history entry to cover that case was tried and removed: it left the wrong screen for the URL after Back and a stray entry after a reload. The phone header's menu closes on Back the same way, through its own root (`back-closing-menu`).

**Focus on a phone.** A full-screen dialog opens with focus on its title, so no keyboard comes up until the person taps a field. `DialogContent` does this, and the ring shows only to someone using the keyboard. Don't focus a field as a form mounts: use `useFocusOnMount`, which does it on a computer only. The exception is a dialog that only asks for one new thing, such as Add a Role: its `onOpenAutoFocus` focuses the field on both layouts, so it is ready to type in. A yes-or-no question keeps its own focus.

## List rows

The Item parts are bricks too: `Item`, `ItemGroup`, `ItemContent`, `ItemTitle`, `ItemDescription`, `ItemActions`, `ItemHeader` and `ItemFooter`, each from its own folder in `components/`. A phone list is edge to edge with a line between rows: `ItemGroup`'s `layout="page-rows"` (`top-page-rows` when it starts the page), each row an `Item` with `layout="page-row"` holding a `PageRowButton`, whose `summary` is optional. `layout="ruled"`, on both `ItemGroup` and `Item`, is a sheet's list with a line under each row and the list's own side padding kept. Lint fails an import of these names from shadcn's `item`, and a `className` on one of the bricks.

## Accordions

`Accordion`, `AccordionItem`, `AccordionTrigger` and `AccordionContent` are bricks, each from its own folder in `components/`. `Accordion`'s `layout` is `framed` (one box round the sections), `cards` or `page-rows` (edge to edge on a phone). `AccordionItem`'s `look` covers `card`, `page-row` and the Rota's `warning-line`, `needs-cover-line`, `warning-box` and `box`. `AccordionTrigger`'s covers a Staff Member's `section`, the three form summaries (`summary`, `spaced-summary`, `tall-summary`) and the Rota's `line`, which hides the chevron, and `box`, a one-line row that keeps it. `AccordionContent`'s is `section`, `fields` or `close-fields`. Lint fails an import of these names from shadcn's `accordion`, and a `className` on one of the bricks.

`AccordionContent` always sets `h-auto`. shadcn gives the content's inner box the height Radix measured, so anything that grows after the section opens, or is measured wrongly, is cut off, and Playwright still counts a cut-off field as visible.

## Cards

`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardAction`, `CardContent` and `CardFooter` are bricks, each from its own folder in `components/`. `Card`, `CardTitle` and `CardAction` each have a `look`, and `CardContent` and `CardFooter` a `layout`. The Draft with AI panel moves over, and lint starts to reject the shadcn imports, in #1538.

## Red buttons

A button that archives, deletes or removes something is a `DestructiveButton` (`components/destructive-button/`), so no caller writes the red classes. On a phone it is white with red text, the same as the red button in a yes-or-no question (`components/destructive-looks/`), and it stays red under a mouse pointer. On a computer it is shadcn's `destructive` button.

## Full-size buttons

A button that answers a page on its own, such as Log in, Draft or Try again, is a `FullSizeButton` (`components/full-size-button/`). Below the computer width it is 50 px high with 16 px bold text and room at the sides, like the buttons at the bottom of a phone dialog. On a computer it is the plain shadcn button, so `variant` and `size` work as usual. A dialog's footer sizes its own buttons, so use `Button` there.

## Form boxes

`Input`, `Textarea` and `NativeSelect` are bricks, each from its own folder in `components/`. `Input`'s `look` covers its height and width, and `NativeSelect`'s `look` covers `full`, the taller phone boxes, `fits-chosen` (the phone Rota's Department dropdown, as wide as the chosen name) and the `TimeBox`'s hour and minute boxes. `NativeSelectOption` and `NativeSelectOptGroup` still come from shadcn. Lint fails an import of these three names from shadcn, and a `className` on one of the bricks.

## Field parts

`Field`, `FieldSet`, `FieldLegend`, `FieldLabel`, `FieldDescription` and `FieldTitle` are bricks, each from its own folder in `components/`. `Field`'s `width` covers `hug` and `both-columns`, and `row="tap"` is a tick row a thumb can hit. `FieldSet` has a `gap` and a `frame`, and `FieldLegend` and `FieldLabel` each have a `look`. `FieldError` comes from `components/field-error/`. Bank Holidays, Opening Hours, Shift Needs and Special Days use them. The other features move over, and lint starts to reject the shadcn imports, in #1062.

`DatePicker` sets its own height: `look="tall"` is the phone's.

## Splitting a component

A `.tsx` file holds one component and no hooks (ADR-0018). Each item has its own folder, in a folder for its kind, and the folder holds the item's main file, its tests and its private parts:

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

- **Kind folders.** They are `components/`, `hooks/`, `queries/` (mutations too), `utils/` and `schemas/`. A dialog is a component, so there's no `dialogs/`. App-wide `components/` and `lib/` skip the kind folder: `components/page-loading/page-loading.tsx`, `lib/api/api.ts`. `code-style/item-folders` reports a file outside an item folder, or an item folder without a main file named after it.
- **An item's main file is public; the rest of its folder is private to it.** Anything may import `special-day-form.tsx`, but only the files in `special-day-form/` can import `use-special-day-form.ts` or `date-field/date-field.tsx`. A folder inside an item, such as `date-field/`, follows the same rule. Its main file is open to `special-day-form/`, and anything else in it only to `date-field/`. ESLint (`code-style/private-children`) reports any other import, from the feature, another feature, a route or a test outside the folder.
- **An item sits in its kind folder only while it's shared.** An item stays at `features/<feature>/<kind>/<item>/` only when two or more items in its feature use it, a route or `main.tsx` uses it, or another feature does. App-wide `components/<item>/` and `lib/<item>/` follow the same rule, counting users across the app in place of the feature. Otherwise it moves inside the folder of the one item that uses it, deep enough to hold every file that imports it, still in its own `<item>/<item>.ts(x)` folder and now private there. This applies all the way down: `skipped-shifts` sits inside `draft-with-ai-panel`, which sits inside `draft-with-ai`, which sits inside `rota-page`. Queries and mutations follow the same rule, so `delete-shift-mutation` lives inside `delete-shift-dialog`. `apps/web/__test__/item-placement.test.ts` reports an item in a kind folder that none of these keeps there.
- **Hooks go in `.ts` files.** A private hook goes in the item's folder; a feature's queries and mutations go in `queries/`.
- **Plain helpers stay in the one file that uses them.** A plain helper is a Zod schema, a pure function or a constant. Once the item's private parts share one, move it to a private file in its folder.
- **Tests go through the main file.** Give a private part its own test, next to it, only when its logic can't be reached sensibly from outside.

## Reading and changing data

Three rules keep server data in TanStack Query's cache and out of props and state. Where the calls sit follows `.claude/skills/writing-hooks/SKILL.md`: a single query or mutation call, as in `RenameVenueForm` below, stays in the component, and a component with more, such as a mutation and the open state it closes, calls one exported hook.

**Read cached data through a hook that takes IDs.** A component that needs data its route has already loaded takes the IDs, or the Staff Link token, as props and reads the data itself with `useSuspenseQuery`, directly or through a feature hook such as `useRotaWeek`. The route still loads every query in its `loader`, so nothing fetches on mount. A route may read a query for its own layout, such as a heading or an empty state, but not only to pass the data down.

```tsx
// Bad: the route reads the Venue only to hand it to the form.
const { data: venue } = useSuspenseQuery(venueQuery(venueId));
return <RenameVenueForm venue={venue} />;
```

```tsx
// Good: the form takes the ID and reads the Venue from the cache the route's loader filled.
export function RenameVenueForm({ venueId }: { venueId: string }) {
  const { data: venue } = useSuspenseQuery(venueQuery(venueId));
```

The exception is a list row handing its own object to a dialog or form for that row. The Staff page passes each `staffMember` into its edit form and its archive and Staff Link dialogs, because the row already has it.

**Put each mutation in a `use<Action>` hook in its feature.** The hook, such as `useArchiveStaffMember` or `useRenameVenue`, owns the request, the cache update and the error toast. The component, or its hook, only calls `mutate`. A form that puts API error codes on its fields passes its form into the hook, as `useAddStaffMember(venueId, { form, onSuccess })` does. Anything that is only the component's UI, such as closing a dialog or focusing a field, goes in an `onSuccess` option. Navigating to the result, as `useCreateVenue` does, stays in the hook, so the button stays disabled until the next page opens.

```tsx
// Bad: the dialog builds its own request, cache update and error handling.
const archive = useMutation({
  mutationFn: () => apiPost(`${staffMemberPath(venueId, staffMember.id)}/archive`, …),
  onSuccess: () => updateStaffMembers(queryClient, venueId, …),
  onError: (error) => toast.error(apiErrorMessage(t, error)),
});
```

```tsx
// Good: `useArchiveStaffMember` does the work. The dialog's own hook only says what happens to its UI.
export function useArchiveDialog(venueId: string, staffMemberId: string) {
  const [open, setOpen] = useState(false);
  const archive = useArchiveStaffMember(venueId, staffMemberId, {
    onSuccess: () => setOpen(false),
  });
  return { open, setOpen, archive };
}
```

**Never copy query or mutation data into `useState`.** Read `query.data` or `mutation.data`, and call `mutation.reset()` to clear a result. `useState` is for UI state only, such as whether a dialog is open or which row is being edited. The one exception is a box that shows something as it was when it opened, so that a refresh can't change it under somebody typing: keep that copy in `useState`.

```tsx
// Bad: a second copy of the result, which has to be cleared by hand.
const [result, setResult] = useState<SendUpdatesResult | null>(null);
const sendUpdates = useMutation({ mutationFn: …, onSuccess: setResult });
```

```tsx
// Good: the mutation already holds its result, and `reset()` clears it when the dialog reopens.
const sendUpdates = useSendUpdates(venueId, weekStart);
const result = sendUpdates.data;
```

## Composing instead of wrapping

Do not wrap shadcn components only to save markup.

```tsx
// Bad: a wrapper that only saves markup. It already needs `inputProps` to pass through anything its own props don't cover.
type TextFieldProps = {
  label: string;
  error?: string;
  description?: string;
  inputProps?: React.ComponentProps<typeof Input>;
};
```

```tsx
// Good: instead of `TextField`, compose the shadcn components where they are used. Every prop is available, including `ref`.
<Field data-invalid={!!errors.email}>
  <FieldLabel htmlFor="email">{t('auth.email')}</FieldLabel>
  <Input
    id="email"
    type="email"
    aria-invalid={!!errors.email}
    aria-describedby="email-error"
    {...form.register('email')}
  />
  <FieldError id="email-error" errors={[errors.email]} />
</Field>
```

Validation belongs to the form's Zod schema through React Hook Form (ADR-0007), so a field never sets `required`, `maxLength` or its own checks.

Connect a native field (`Input`, `Textarea`, `NativeSelect`) with `register`, as above. Use `useController` only for a component that isn't a native field, such as shadcn's `Checkbox` or the `RolePicker` popover, or for a `NativeSelect` whose options depend on another field. `register` writes the value straight to the DOM, so setting a value before React has rendered its `<option>` leaves the select showing the wrong choice. The usual Role select in `staff-member-roles-form.tsx` is that case. Its options are the ticked Roles.

To focus a field when a form opens, call `useFocusOnMount(form.setFocus, 'name')` from `lib/use-focus-on-mount/use-focus-on-mount.ts`. For a field connected with `useController`, pass `field.ref` to the element so `setFocus` can reach it.

If the same field is repeated across forms, wrap it so the wrapper makes the decisions.

```tsx
// Good: the props describe what the field is for. The component sets the label, the show/hide toggle, `autoComplete` and error display, so every password field works the same way.
type PasswordFieldProps = {
  name: string; // reads the value and error from the form context
  purpose: 'sign-in' | 'new-password'; // sets `autoComplete` and the hint
};
```

```tsx
// Bad: props for changing what it renders. Callers still make every decision, and it is turning into `TextField`.
type PasswordFieldProps = {
  label?: string;
  showToggle?: boolean;
  autoComplete?: string;
  description?: string;
  error?: string;
  inputProps?: React.ComponentProps<typeof Input>;
};
```

If one form needs a different label or a description, compose `Field` there instead of adding a prop.

## Showing errors

Each mutation handles its own errors in `onError` (ADR-0009). Put a code the form can fix on its field or on `root` with `setError`. Send everything else to a toast with `toastApiError(t, error)` from `lib/api-error-toast`. It shows nothing for an `ApiDownError`, because the banner is the one warning while the API is down, and lint rejects `toast.error(apiErrorMessage(t, error))` written by hand. Don't render a catch-all API error inside the form. `<Toaster />` is rendered once, in `components/app-shell/app-shell.tsx`.

When a route's data fails to load, its `errorComponent` replaces the page with `PageLoadError`, never a toast. Every route with a `loader` or a data-loading `beforeLoad` has one, or sits under a parent that has. `PageLoadError` shows the translated message and a **Try again** button that reloads the route, or calls `onTryAgain` when one is passed, as the whole Rota on a Staff Link does. For `not_found`, where retrying won't help, it shows `NotFoundMessage` instead, with the message and a **Go to home** link. The root route's `notFoundComponent` shows the same `NotFoundMessage` for an unknown address. A route whose error replaces the whole page uses `FullPageLoadError`, which wraps it in a `<main>`; under a parent layout that already has one, it uses `PageLoadError` on its own. The signed-in layout's own error is `AuthenticatedPageLoadError`, which keeps the app header above the error, at the app's width.

When the API is down, `lib/api/api.ts` throws an `ApiDownError`, and `lib/api-status/api-status.ts` handles it. `ApiStatusAlert`, rendered once in `components/app-shell/app-shell.tsx`, shows the banner and checks `/api/health` until the API is back. Then it reloads every query and route. The banner floats at the bottom of the screen, over the page rather than in its flow, so nothing on the page moves when it shows or goes. While the browser is online, a page whose data failed for that reason shows `PageLoadError`'s muted "This page will load when Rota Ready is back." line, never a red error, because the banner already warns the user (for an offline browser, see [ADR-0009](adr/0009-where-errors-show.md)). A page loaded while the API is down still shows the app header, through `AuthenticatedPageLoadError`, so the Owner can reach Help or log out. A mutation that fails because the API is down shows no toast, through `toastApiError`, and its form or dialog stays open with what the Owner typed, so they can save again once **Back online** shows. Before any of the app's code has run, `index.html` shows a plain spinner inside `#root`, which React replaces on its first render. While a page is loading, `PageLoading` says "taking longer than usual" after 5 seconds, until the page arrives, and no banner shows. Otherwise, such as during a slow save, a request still waiting after 5 seconds shows the same line as a banner that isn't red. The banner stays until no request has been in flight for 2 seconds, so a chain of slow requests doesn't make it flash. After 90 seconds with no answer, a request counts as down. Health checks get the same 90 seconds. Any successful answer clears the down banner. While the browser is offline, the banner says so and no health checks run until it's back online.

Show a success toast (`toast.success`) only when nothing on the page changes to show the result, such as an email being sent. When the page updates, that is the confirmation.

## Customising a component

Use the first option that works. Each one costs more at upgrade time than the one before.

1. **The theme.** Colours, radius, fonts and spacing are design tokens in `apps/web/src/index.css`. Changing a token changes every component, and costs nothing at upgrade time.
2. **`className` where it is used.** Every component merges `className` with its own classes using `cn` (tailwind-merge), so a conflicting class wins. Use this for anything contextual, such as a width in one layout. A part with a brick is the exception: the brick takes no `className`, so give it a named prop instead (ADR-0028). The accordion, dialog, sheet, Item and form box (`Input`, `Textarea`, `NativeSelect`) parts work this way, and the other families follow in their own tickets.
3. **Composition.** Build the behaviour from the component's parts where it is needed, for example `Field`, `FieldLabel`, `Input` and `FieldError` for a form field. See [Composing instead of wrapping](#composing-instead-of-wrapping).
4. **Our own component.** When the first three aren't enough, build a product component in `components/` that uses the shadcn one. `components/field-error/field-error.tsx` is the example: it translates each message, then hands it to shadcn's `FieldError`.

Never edit a file in `src/shadcn/`. The CLI overwrites it when a component is added again or upgraded, and CI fails a pull request that changes one. A pull request that upgrades components with the CLI carries the `shadcn-upgrade` label, which skips that check.

## Looks by state

A component's look often depends on what is true of the thing it shows. One either/or on an element stays inline: `isMidnight ? 'w-0.5' : 'w-px'`, or `isClosed && 'day-closed'`. A second condition means the states need names, and `code-style/one-class-condition` fails a `className` or `cn()` with two or more.

Which tool names them depends on how the states relate.

**One state at a time.** A box is closed, off, past or free, never two of them. Keep the classes in a plain object, and let a small function pick the key, as `phone-add-shift-trigger.tsx` does. Type the function's result `keyof typeof boxClassNames` (or the object with `satisfies Record<State, string>`), so a state missing from the object fails typecheck.

**Several facts that affect each other.** A phone Shift box can be closed, need cover, be drafted and carry a warning, in combination. Write a layered `cva`, as `phone-shift-button.tsx` does:

```ts
const shiftBox = cva('border-2 border-transparent bg-shift text-shift-foreground', {
  variants: {
    closed: { true: 'bg-closed text-closed-foreground' },
    needsCover: { true: 'bg-needs-cover text-needs-cover-foreground' },
    drafted: { true: 'border-dashed border-primary' },
    warning: { true: 'border-warning-border' },
  },
  compoundVariants: [{ needsCover: true, warning: true, class: 'inset-ring-2 inset-ring-needs-cover-foreground' }],
});
```

- The ordinary look is the base, and each fact is one true/false variant.
- Where two variants set the same thing, the later one wins. The order of the variants is their priority, so no function picks a state first.
- `compoundVariants` is only for a look that belongs to a combination and to none of its facts alone.
- The result goes through `cn`, which drops the class underneath: `cn(shiftBox({ ... }))`. Without it both `bg-shift` and `bg-closed` stay on the element.
- A custom colour's name must not match a Tailwind class. `cover` did: `bg-cover` is `background-size`, so `cn` kept it and the colour under it.

**The same question on several elements.** Ask it once, and pick one object that holds the classes and named props for each element, as `department-hours-fields.tsx` and `utils/radio-question-looks/` in Special Days do. Lint doesn't check this one, so review does.

**Write class names out in full.** Never build one from pieces such as `` `bg-${tone}` ``: Tailwind reads the source as text and won't generate it.

## Text size

Text uses the named sizes: `text-xs` (12 px), `text-sm` (14), `text-base` (16), `text-lg` (18), `text-xl` (20), `text-2xl` (24) and up. Round a mock-up's size to the nearest one. A pixel or two of difference is expected. `code-style/no-bracketed-text-size` fails a size in brackets, such as `text-[13px]`, anywhere in `apps/web/src` outside `src/shadcn/`. A bracketed colour, such as `text-[color:var(--x)]`, passes. `text-shift-box` is our own, set in `src/index.css` for the text inside a phone Shift box: `text-xs` that stops growing with the reader's text size when the box runs out of width. It only works inside an `@container`. Don't use it elsewhere.

## Sizes

Heights, widths, padding, gaps, borders and rounded corners use Tailwind's normal sizes, such as `h-12.5`, `gap-1`, `border-x-2` and `rounded-xl`. Round a mock-up's size to the nearest one. `code-style/no-bracketed-pixel-size` fails a pixel size in brackets, such as `h-[50px]`, anywhere in `apps/web/src` outside `src/shadcn/`, and names the size to use. A `calc()`, `min()` or `max()` sum that needs the screen's size, the safe area or half a gap passes, and so does a breakpoint such as `min-[390px]:`.

## Colour

The theme has nine state colours (ADR-0014). Each has three tokens: `--x` for the background tint, `--x-foreground` for text and icons on it, and `--x-border` for borders, stripes and rings. Use them through Tailwind classes, such as `bg-today text-today-foreground border-today-border`.

| Token | Use it for |
|---|---|
| `today` | Today on the Rota, and today's weekday in a usual week |
| `past` | Days before today, and Shifts that have started |
| `closed` | A closed day: outside Opening Hours, or a closed Special Day |
| `unavailable` | A Staff Member's Unavailable day: all day on the Rota, their dates elsewhere, and the red half of a split part-day |
| `unavailable-part` | A day on the computer Rota where a Shift that starts that day overlaps the Staff Member's part-day Unavailable |
| `warning` | Something to check before Publishing, such as a Shift on an Unavailable date |
| `success` | A good outcome, such as a confirmed Shift |
| `shift` | A Shift box on the phone Rota, pale enough for bold black times |
| `info` | Something worth knowing that needs no action, such as the Bank Holidays in a Week |

An unticked checkbox or radio button has a `control-border` edge, at 3:1 or more on the page, a card and every tint. `index.css` gives it to the two parts by their `data-slot`, because shadcn draws them with `border-input`, which the text fields keep: a field's label shows where it is.

Errors and destructive actions keep shadcn's `destructive` token. `add-mark` is the faint plus on an empty, past or closed box of the phone Rota, a single token at 3:1 or more. `needs-cover` is a Shift that needs cover on the phone Rota: a solid purple box, so it is never taken for Unavailable, with `needs-cover-foreground` on it and no border of its own (#1000).

- **Never colour alone.** Every state also shows a label or an icon, so it reads the same to someone who can't tell the colours apart, or on a black-and-white printout. The one agreed exception is a warning on a phone Shift box (#988, decision 20): an amber outline with no triangle, with a light gap inside it on a purple Needs cover box. The words are in Edit Shift and in the box's accessible name.
- **Tints are flat.** Use `bg-x`, never a hatch, stripes or a gradient behind cells or text. A pattern breaks at each cell border, and axe skips text contrast over a background image, so the `accessibility` journey would no longer check it. A state that marks a column, such as a closed day, tints the heading and every cell of the column, and its heading carries the label and icon. On the phone Rota the box in a cell carries a closed day instead of the cell, and a part-day Unavailable box is split diagonally (#999). The computer Rota splits some part-day cells the same way (#1414). [ADR-0014](adr/0014-colour-palette-a-with-aa-contrast-checked-by-machines.md) lists these exceptions.
- **Text on a tint uses its own foreground**, `text-x-foreground` on `bg-x`, never `text-muted-foreground` or another state's colour.
- **Don't use Tailwind's palette classes** (`bg-blue-100`) in product code. If no token fits, add one to `index.css` with all three parts.
- **Changing a token.** `apps/web/__test__/theme-contrast.test.ts` fails if text drops below 4.5:1 on its tint, or a border below 3:1 on its tint or the page. The `accessibility` journey runs axe on the main screens.
- **Light mode only.** The tokens are in `:root` only; dark mode will be decided later. When it is, add the `.dark` values and list `.dark` in the contrast test's token sets.
