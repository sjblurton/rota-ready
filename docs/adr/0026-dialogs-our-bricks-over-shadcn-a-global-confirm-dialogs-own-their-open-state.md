# Dialogs: our bricks over shadcn, a global confirm, dialogs own their open state

Decided with the Owner in the grilling on #893 on 2026-12-22. It started from reviews of #885, #888 and #896, where each PR opened dialogs a different way and #896 counted seven confirm dialogs, with a new one in review, each built on its own.

**The aim: a component's props are its contract.** What sits behind them, shadcn included, can change without any caller changing.

## Decisions

1. **A dialog with one opener owns its open state.** Its parent never sees `open`. Dialogs don't use URL search params.
2. **Three layers.**
   1. **shadcn's parts.** The ones we don't change, such as `DialogTrigger` and `DialogClose`, are imported straight from `@/shadcn/components/ui/dialog`. An ESLint rule bans the names a brick replaces. ADR-0028 gives the header, title, description and footer bricks of their own.
   2. **Our bricks** replace only the parts we change, each in its own item folder under `src/components/` and imported from its own path, with no barrel file: `Dialog`, `DialogContent`, `DialogBody`, then the AlertDialog parts the global confirm needs, and `DialogMoreActions` when a dialog needs it, and `SideSheet`, `SideSheetContent`, `SideSheetBody` and `SideSheetFooter` for the side sheet (decision 9). They are open to composition, carry the phone mock-up's look (`docs/mockups/phone/`, and decision 10 for the way out) and switch between the phone and computer layouts. Every dialog brick root closes on the phone's Back button, `Dialog` and the AlertDialog root alike, so the global confirm is covered too. `useCloseOnBack` lives only in those roots. A second Back reaches the leave guard.
   3. **Product dialogs** have closed APIs and are composed from the bricks.
3. **Triggers.** A dialog with one fixed button renders it itself. A dialog opened from content the caller chooses takes that content as children and wraps it in the trigger. No component exists only to hold open state.
4. **Footer.** `DialogFooter` and `DialogMoreActions` take no slot props. Buttons are their children, and `DialogFooter` also takes the part's own props and a `layout` (ADR-0028). `ActionButton` and the `main`, `second`, `more`, `openers`, `mainOpener` and `isBesideFields` props go.
5. **Shared layouts.** A shared layout that needs something different in each repeated cell takes a render prop named for that cell. It receives only the data, and draws a plain version when none is passed: `renderDayHead(day)`.
6. **A global confirm.**
   - **Store:** one Zustand store, with the dialog mounted once in the root route and its code in `src/components/confirm-dialog/`. It is built on AlertDialog. Only confirmations use a store for now.
   - **Props:** text only. A title, a consequence, optional `lines: string[]` (one line shows as a sentence, more than one as a bulleted list), a confirm label, a `kind` (`confirm`, `destructive`, or `notice`, which only has OK), and an async `onConfirm` (`onOk` for a notice).
   - **While `onConfirm` runs:** Confirm spins and is disabled, and Cancel becomes Close. If the Owner waits, success closes the dialog and a failure shows inside it. If the Owner closes it, a failure shows as a toast that stays until it is dismissed and offers Try again.
   - **Focus** returns to whatever was focused when the dialog opened.
7. **Moves.** Archive, Regenerate Link, Remove from Rota, Delete Shift, Shift changed and Leave without saving move to the global confirm. Publish and Send Updates become product dialogs on the bricks.
8. **Build order.** #896 closes and is rebuilt from these decisions. This ADR and the `docs/building-ui.md` changes come first, in their own PR. Then come the bricks, the global confirm, the other dialogs and a design review against the mock-up. #885 switches to `renderDayHead` and drops `PhoneShift`.
9. **A side sheet on a computer.** Added on 2026-12-23 (#965), after the Owner picked it from the prototype on #963. The bricks compose shadcn's Sheet rather than restyling `DialogContent`. Sheet was picked over shadcn's Drawer, which is made for dragging on a touch screen. Use them on a computer (1024 px and wider) for a panel the Owner reads while still using the page, such as the Staff Member panel. A phone keeps the full-screen `DialogContent`.
   - It opens on the right, 512 px wide and full height, with ✕ on the right. The page behind isn't dimmed or blurred and stays usable, so clicking or focusing outside doesn't close it. Its trigger, ✕, Back and Escape do.
   - One side sheet is open at a time: opening another closes the first, and focus goes into the new one. The app shell holds which one is open (`lib/side-sheets`, #977), and each opener reads and sets its own through `useSideSheet`, so none keeps a second copy (the exception to decision 1). The phone's dialog reads the same state.
10. **One way out of a full screen (#996).** On a phone every dialog fills the screen and reads as a page, so `DialogContent` draws a back arrow (←, named "Back") at the top left and no ✕. It is the phone's Back with a button: it closes through the same `onOpenChange`, so a leave guard asks first and a form that is saving stays open (decision 11), and it goes one step from a nested dialog. This replaces the ✕ on the right for phone dialogs. A computer keeps the ✕ on dialogs and side sheets. A button that only goes back is `DialogCancel` (`components/dialog-cancel/`), which draws nothing on a phone; a screen that only exists on a phone has no such button at all. A confirm question is not a page: it keeps both its buttons and gets no arrow.
11. **A form can't be closed while it saves (#951).** A save that answers late otherwise closes a form opened after it was sent, and keeping that form open instead leaves it holding what it read before the save, so its own save undoes the first one. Every form that its own save closes passes `isSaving` to `useUnsavedChangesRef`, and `DialogContent` holds itself open while any form inside it is saving: the back arrow or ✕, `DialogCancel`, Escape, a click outside and the phone's Back do nothing. `lib/api` gives up on a request after 90 seconds, counted from before it asks for the sign-in token, so a token refresh that hangs ends as an outage and frees the form. A form that closes outside a dialog, such as a Staff Member's sections on a computer, holds itself with `HoldOpen`.

## Zustand

Zustand is a new library, so it sits beside ADR-0004's stack. It holds the one global confirm and nothing else. TanStack Query still holds server data (`docs/building-ui.md`, *Reading and changing data*), and `useState` still holds a component's own UI state, including a dialog's `open`. Anything else that wants a store needs its own decision. The ticket that builds the store adds the dependency.

## Considered Options

- **A closed `AppDialog` with slot props** (`main`, `second`, `more` and the rest). Every new dialog needs one more slot, until its props mirror the parts it wraps (`docs/building-ui.md`, *Product components*). Rejected for children-only parts.
- **The parent holds `open`.** It makes components such as `PhoneShift`, which exist only to hold `EditShiftDialog`'s open state, and every caller needs a `useState` pair. Rejected for a dialog with one opener.
- **URL search params for open dialogs.** Rejected. A reload or a shared link would reopen a dialog, and the phone's Back button is already handled by `useCloseOnBack`.
- **A React-node `details` prop on the confirm.** The global confirm takes text only: `lines: string[]` gives a sentence or a list, and no caller passes markup through a store.

## Still open

- The props of each brick beyond those listed above. The bricks ticket settles them.
- How a product dialog that needs several openers composes its triggers. Decision 3 covers one fixed button and caller-chosen content.

## What this changes

`docs/building-ui.md` gets a *Dialogs* section that replaces *Dialogs on a phone*, which describes `FormDialog`. `FormDialog` stays until the bricks replace it. No code changes in this PR.
