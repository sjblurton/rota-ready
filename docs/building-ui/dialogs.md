# Dialogs and phones

For anyone changing a dialog, side sheet, confirmation or warning, or a screen that differs on a phone. Part of [Building UI](../building-ui.md); ADR-0026 has the decisions.

## The parts

Compose a product dialog from [bricks](parts.md#bricks). They switch between the phone and computer looks, so it writes no `max-sm:` classes. Parts we don't change, such as `DialogTrigger`, come from shadcn.

- **Inside `DialogContent`:** `DialogHeader`, then `DialogBody` for the fields and `DialogFooter` for the buttons. It draws its own ✕ or back arrow.
- **A Cancel that only goes back** is a `DialogCancel`, which draws nothing on a phone. Wrap it in `DialogClose` or give it `onClick`.
- **One fixed trigger:** the dialog renders its own button. **Caller's content:** take it as children and wrap it in the trigger, as `EditShiftDialog` does.
- **No URL search params** for an open dialog.

## Nothing jumps

A message that appears shouldn't move what you just pressed. Put it below the control that brings it.

- **A new kind of dialog** on a computer takes `computerBox` (`lib/computer-box/`), so it opens at the top and grows down.
- **A scrolled dialog** jumps back when a message goes. Wrap its fields in `KeepsItsHeight`, as Add a Shift does.

## Warnings

Warnings take one line, so another one moves nothing. Use `FoldedWarnings` (`features/rota/components/rota-page/folded-warnings/`).

- **Props:** `label` is a title or a count, `children` is what opens. With one warning, `only` shows it unfolded if it fits.
- **Screen readers:** add your own `role="status"`, visually hidden, outside the line and always on the page.
- **Above a dialog's buttons:** put it in a `DialogFooterLine`, first in `DialogFooter`, as `ShiftWarningsLine` does. The line keeps its room when empty.

## Side sheets

On a computer, use a side sheet for a panel read while still using the page, such as the Staff Member panel. A question or a form to finish stays a `Dialog`.

- **Parts:** `SideSheet` holds `SheetTrigger` and `SideSheetContent`. That holds `SheetHeader`, `SideSheetBody` and, for buttons, `SideSheetFooter`.
- **Open state:** take it from `useSideSheet` (`lib/side-sheets/`), so only one sheet is open.
- **On a phone** it is a `Dialog`: the product component picks with `usePhoneLayout`.

## Saving

A form can't be closed while it saves.

- **In a dialog:** put `useUnsavedChangesRef({ hasChanges, isSaving })` on the `<form>`, even with nothing to ask about (`hasChanges: false`).
- **Its Cancel** is a `DialogCancel`, which `DialogContent` disables for you. Any other button that closes it takes `disabled` itself.
- **In a page,** with something that can close the form: wrap that part in `HoldOpen` with `useHoldOpen`, and disable those buttons.

## Yes-or-no questions

Call `askToConfirm` (`components/confirm-dialog/confirm-dialog.tsx`). It takes text, never React nodes.

- **`kind`:** `confirm`, `destructive` for the red button, or `notice`, which only tells and takes `onOk`.
- **`actionKey`:** the action and its target, such as `archive-staff-member:<id>`, so it isn't sent twice.
- **Failures:** pass `mutateAsync` as `onConfirm` with no `onError` toast. The confirm shows the failure itself.
- **Opener gone by closing time?** Name `focusIfOpenerGone`.

Anything more than a question is a product dialog. Publish and Send Updates keep `role="alertdialog"`, ignore outside clicks, can't be left while sending (`closeDisabled`) and show the result.

## Phones

- **Back button:** it closes the top dialog with no code of yours. Only a root, such as `Dialog` or `SideSheet`, calls `useCloseOnBack`.
- **Focus:** a full-screen dialog focuses its title, so no keyboard pops up. Use `useFocusOnMount`, never focus a field as a form mounts.
- **The exception:** a dialog asking for one new thing, such as Add a Role, focuses the field in `onOpenAutoFocus`.
- **Layout:** `usePhoneLayout` doesn't switch while a dialog, sheet or `[data-holds-layout]` element is open, so typing isn't lost.
- **Resizing in a journey:** use `resizeWindow`. With a dialog open, close it and then wait for the new layout with a retrying `expect`.
- **A new screen or dialog** gets a line in `apps/web/e2e/phone-fit/`.
