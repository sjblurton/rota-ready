# Dialogs and phones

For anyone changing a dialog, side sheet, confirmation or warning, or a screen that differs on a phone: which parts to use and how they must behave. Part of [Building UI](../building-ui.md); ADR-0026 has the decisions.

## The parts

Parts we don't change, such as `DialogTrigger` and `DialogClose`, come from `@/shadcn/components/ui/dialog`, and the rest are [bricks](../building-ui.md#bricks). A part we don't change gets a brick only when we first need to change it. The bricks switch between the phone and computer looks, so no product dialog writes `max-sm:` classes. A product dialog, with a closed API, is composed from them.

`DialogContent` draws the way out itself: a ✕ on a computer, and on a phone a back arrow. Put `DialogHeader`, then a `DialogBody` for the fields and a `DialogFooter` for the buttons, inside it. A Cancel that only goes back is a `DialogCancel`, which draws nothing on a phone; wrap it in `DialogClose` or give it `onClick`.

**Triggers.** A dialog with one fixed button renders that button itself. A dialog opened from content the caller chooses takes that content as children and wraps it in the trigger, as `EditShiftDialog` does. Dialogs don't use URL search params.

## Nothing jumps

A message that appears shouldn't move what you just pressed, though a button at the bottom of a dialog can still move down. So a computer dialog opens at the top of the screen and grows down: `computerBox` (`lib/computer-box/`) does this, and a new kind of dialog takes it too. Inside a dialog or a page, put a message below the control that brings it. A dialog scrolled to its end is pulled back when a message goes, so Add a Shift and Edit Shift put their fields in `KeepsItsHeight` (`features/rota/components/rota-page/rota-grid/keeps-its-height/`).

**Warnings take one line.** `FoldedWarnings` (`features/rota/components/rota-page/folded-warnings/`) shows one short warning as it is, and folds a longer one or several behind a title or a count, so another warning moves nothing. Give it the title or the count as `label`, what it opens to as `children`, and, when there is just one, `only`: its `words`, measured to see whether they fit, and the `line` to show when they do. The caller adds its own visually hidden `role="status"` that stays on the page, outside the line. In Add a Shift and Edit Shift (`ShiftWarningsLine`) the line sits above the buttons (`DialogFooterLine`, first in `DialogFooter`), its room kept when there is no warning, and other notices go below **Notes**. The phone's Rota still folds a single warning.

## Side sheets

On a computer, a panel the Owner reads while still using the page, such as the Staff Member panel, is a side sheet (ADR-0026, decision 9), built from `SideSheet`, `SideSheetContent` and the other side sheet bricks; `SheetTitle` and `SheetTrigger` come from shadcn. `useSideSheet` (`lib/side-sheets/`) gives `SideSheet` its `sheetId`, `open` and `onOpenChange`, so only one sheet is open. In `SideSheetContent` put `SheetHeader`, then `SideSheetBody`, then a `SideSheetFooter` if there are buttons, with `SheetTrigger` beside it. `useSideSheet` holds the open state at every width. On a phone it is a `Dialog`, and the product component picks with `usePhoneLayout`. A question or a form to finish stays a `Dialog`.

## Saving

A form can't be closed while it saves (ADR-0026, decision 11). Put `useUnsavedChangesRef({ hasChanges, isSaving })` on the `<form>` element, also on a form with nothing to ask about (`hasChanges: false`). Its Cancel is a `DialogCancel`, never a plain button in a `DialogClose`. `DialogContent` then disables its arrow or ✕ and `DialogCancel`, and ignores Escape, the phone's Back and a click outside, until the save answers or fails. A Cancel that isn't a `DialogCancel` takes `disabled` itself. A form shown in the page rather than a dialog, with something that can close it, wraps that part in `HoldOpen` with `useHoldOpen`, and disables those buttons.

## Yes-or-no questions

Call `askToConfirm` from `components/confirm-dialog/confirm-dialog.tsx` for a question that needs a yes or a no. Its props are text only, so pass no React nodes. `kind` is `confirm`, `destructive` (the red button) or `notice`, which only tells the Owner something and takes a plain `onOk`. An `actionKey` naming the action and what it acts on, such as `archive-staff-member:<id>`, stops it being sent twice. The confirm shows a failure itself, so pass `mutateAsync` as `onConfirm` and give that mutation no `onError` toast. A request whose opener may be gone by the time it closes can name `focusIfOpenerGone`. Zustand holds only confirmations.

A dialog that is more than a question, such as Publish and Send Updates, is a product dialog on the bricks. Those two keep `role="alertdialog"`, don't close on a click outside, can't be left while they send (`closeDisabled`), and show the result in the same dialog.

## Phones

**Back button.** The phone's Back button closes the topmost open dialog, so a dialog needs no history code of its own. Only a root calls `useCloseOnBack`: `Dialog`, `SideSheet`, the confirm's `AlertDialog` and `BackClosingMenu`. On the first page in the tab, as when a Staff Link is opened from a text, Back leaves the page.

**Focus on a phone.** A full-screen dialog opens with focus on its title, so no keyboard comes up until the person taps a field. `DialogContent` does this, and the ring shows only to someone using the keyboard. Don't focus a field as a form mounts: use `useFocusOnMount`, which does it on a computer only. The exception is a dialog that only asks for one new thing, such as Add a Role: its `onOpenAutoFocus` focuses the field on both layouts, so it is ready to type in. A yes-or-no question keeps its own focus.

**Phone layout.** `usePhoneLayout` keeps the old layout while a dialog, sheet or `[data-holds-layout]` element is on the page, so turning a tablet can't lose what was typed. A journey resizes with `resizeWindow` (`apps/web/e2e/resize-window.ts`). With a dialog open it returns once the switch is held, so after closing the dialog, wait for the new layout with a retrying `expect`.

**Phone check.** Every screen and dialog has a line in `apps/web/e2e/phone-fit/`, so add one with a new screen.
