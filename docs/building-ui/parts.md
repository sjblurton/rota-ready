# Parts

For anyone changing a button, list, accordion, card or form field: which of our parts to use, and how. Part of [Building UI](../building-ui.md).

## Bricks

A brick is our version of a shadcn part we restyle. Import it from its own folder in `components/`, with no barrel file.

It takes its part's props except `className` and any the brick decides itself, so a second look is a named prop (ADR-0028). Lint fails the shadcn import, except for the `Field` parts until #1062 and the `Card` parts until #1538.

## List rows

A row with a title, details and an action uses the `Item` parts, not a hand-built `<li>`. Give each `Item` `role="listitem"` and the `ItemGroup` an `aria-label`. A text-only list, or a row that expands into a form, stays a plain list.

On a phone, use `ItemGroup`'s `layout="page-rows"` (`top-page-rows` at the top of a page), with `Item`s of `layout="page-row"` holding a `PageRowButton`. A sheet's list takes `layout="ruled"` on both.

## Accordions

`Accordion`, `AccordionItem`, `AccordionTrigger` and `AccordionContent` are bricks.

`AccordionContent` always sets `h-auto`, so keep it. shadcn fixes the inner height, so content that grows is cut off, and Playwright still counts it as visible.

## Cards

`Card` and its parts are bricks. The Draft with AI panel moves over in #1538.

## Red buttons

A new button that archives, deletes or removes something is a `DestructiveButton` (`components/destructive-button/`). Some older ones aren't yet, so don't copy them.

## Full-size buttons

A button that answers a whole page, such as Log in or Try again, is a `FullSizeButton` (`components/full-size-button/`).

Inside a dialog, a side sheet or one section of a page, a button labelled **Try again** is a plain `Button`. So are the buttons in a dialog's footer.

## Fields

`Field` and its parts are bricks, and `FieldError` comes from `components/field-error/`. Some features still use shadcn's, until #1062.

Validation belongs to the form's Zod schema (ADR-0007), so a field never sets `required`, `maxLength` or its own checks.

A field that can show an error sets `aria-invalid` and names the error's `id` in `aria-describedby`. Its `FieldError` takes that `id`.

Connect a native field (`Input`, `Textarea`, `NativeSelect`) with `register`. Use `useController` for anything else, such as `Checkbox` or `RolePicker`.

Also use `useController` for a `NativeSelect` whose options depend on another field, as in `staff-member-roles-form.tsx`. `register` can set its value before the `<option>` exists, which shows the wrong choice.

To focus a field when a form opens, call `useFocusOnMount(form.setFocus, 'name')` from `lib/use-focus-on-mount/`. With `useController`, pass `field.ref` to the element so `setFocus` can reach it.
