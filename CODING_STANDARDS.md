# Coding standards

The judgement calls a reviewer checks in every diff. Each one comes from review comments that kept coming back. `AGENTS.md`, `docs/building-ui.md`, `docs/adr/` and `.claude/skills/scenario-tests/` also apply, and a rule that a lint or CI check enforces isn't repeated here.

## Fixed sets use named values

A value from a fixed set comes from the thing that defines the set:

- **A Prisma enum:** `ShiftResponse.pending`, `RotaStatus.draft`.
- **A shared zod enum:** `apiErrorCode.not_found`, which is `apiErrorCodeSchema.enum`.
- **A `const` object** for a set that exists only in one place, such as the variants of a badge.

A string literal is fine in a test assertion, which checks what goes over the wire, and in a type position such as `Refused<'not_found'>`.

## Use the library's own setup

Before writing glue, use the library's documented integration:

- `pino-http` for request logging
- `zodResolver` and the shared schemas for form validation
- shadcn components for UI
- Prisma for queries. Raw SQL is only for what Prisma can't express, such as row locks or copying one column into another. Name the function for what it does, and say in the PR what Prisma couldn't do.

Flag custom wrappers, scripts or helpers that redo what a dependency already does, and tests of a library's own behaviour.

## Every effect earns its place

Before accepting a `useEffect`, check whether rendering, an event handler, a route loader, a redirect or TanStack Query gives the same result. An effect is right for keeping in step with something outside React, such as a timer, a browser event or a subscription. The PR says why each new one is needed. Flag one that doesn't.

## Every use of `document` gets questioned

Flag every use of `document` in React code, not only lookups, and ask for its reason. Use instead:

- a ref, in place of finding an element (`useRef` for one, `useElementReferences` in `apps/web/src/lib/` for several);
- a React event handler, or a hook that owns the listener, in place of a hand-made listener on `document`;
- state or a query, in place of reading something off the page.

A use is fine when no React option can do the job, such as `document.activeElement` to return focus after a dialog, or `document.visibilityState`. The PR then says why.

## New state from old state

When the next value depends on the current one, pass the setter a function that works it out from its own parameter: `setCount((old) => old + 1)`. Lint catches only a `useState` setter given a value that names its state, so flag the rest: a function that reads the state from outside (`setCount(() => count + 1)`), a value worked out from the state first and then passed, and a setter from a hook or a prop. The function only works out the new value. If the handler also has to tell something else, look for a second copy of the same state and remove it.

## Looks by state get names

Past one either/or in a component's look, the states are named (`docs/building-ui.md`, **Looks by state**). Flag a question asked again on another element, or a chain of conditions moved into a variable or helper to get past lint.

## A component finds out where it is

A component that looks or works differently on a phone asks `usePhoneLayout` itself. Its parent doesn't pass `phone` or `isInBar`.

- **The same difference in two components** goes in one small component that both use.
- **Different parts on a phone and a computer**, not one difference: ask once and render one of two components, as `RotaPage` renders `PhoneRota` or `ComputerRota`. What both show is a shared component that each places. Flag a component that repeats `isPhone &&` or `!isPhone &&` down its JSX.
- **A difference the component can't find out**, such as whether it's in a dialog that already has a heading, can be one prop. Before adding a second, split the component, or let the parent pass the part that differs as `children`.
- **A fact about what is shown**, such as `isRemoved` or `hasShiftNeeds`, is a normal prop.

## A product component's props describe the product

A product component's props name the product concept, not a layout slot (`isBesideFields`, `main`/`second`) or a pass-through of HTML props (`ComponentProps<'button'>`). Flag a prop a parent sets only to arrange the component. Styled building blocks, such as the dialog bricks in `src/components/dialog/` and atoms like `DayHeadButton`, are open on purpose and may pass an element's props through.

## A dialog with one opener owns its open state

Flag a component that exists only to hold a dialog's open state, and a parent passing `open` or `onOpenChange` to a dialog that has one opener (ADR-0026, `docs/building-ui.md`, *Dialogs*).

## A render prop is named for its cell

A shared layout that needs something different in each repeated cell takes a render prop named for that cell, such as `renderDayHead(day)`, and passes it only the data. Flag a generic name (`render`, `children` as a function) or a prop that hands over the layout's own elements (ADR-0026).

## A confirmation uses the global confirm

A yes/no question before an action goes through the global confirm in `src/components/confirm-dialog/`. Flag a new dialog built only to ask one (ADR-0026, `docs/building-ui.md`, *Dialogs*).

## Comments

Challenge every comment in the diff: could a name, a smaller function, a structure or a test say this instead? The writer has to argue for keeping it. In app code, comments should be very rare, and these kinds are the most likely to pass:

- an explanation of a regular expression
- `@ts-expect-error` with its reason
- `/** @deprecated Use X instead. */` on an export

Anything else is very unlikely to pass.

`.mjs` and shell scripts can be hard to follow, so:

- A new script starts with a few lines saying what it does, when it runs and how to use it.
- A PR that changes a script without those opening lines adds them. Scripts the PR doesn't change stay as they are.
- A script's test file (`*.test.mjs`) needs no opening lines.
- A hard-to-read part has a note explaining it.
- Any other comment is challenged as in app code.

A YAML workflow has no comments, with one exception: a comment stays when a tidy-up of those lines would break security or ordering, and no test or check would catch it.

ADR-0027 has the reasons, and the separate rule for migrations.

## Build what the ticket uses

Every helper, option, script and config line in the diff is used by the ticket's behaviour or its tests. Flag anything a reviewer would ask "do we need this?" about, such as a speculative parameter or a check script for something CI or Playwright already covers.

## The same control sits in the same place

When a diff adds a control to several screens, or to a screen whose siblings already have it, put the screens' screenshots side by side, at computer and phone width. It has the same position, wording and look on each. Flag a difference that the ticket doesn't ask for.

## Function arguments

- **Two parameters of the same primitive type become one object**, wherever they sit in the list, because they compile in the wrong order. A database client or transaction stays the first positional value and the rest go in the object: `findRole(db, { venueId, id })`. A function whose parameters a library or the language sets, such as a sort's compare function, keeps them.
- **Different types are a judgement call.** A string and a number, or a string and an object, can stay separate. Use an object when it makes the call easier to read.
- **Pass an id as a string named for what it identifies.** `venueId: string`, not `venue: { id: string }`. A function that uses more of the record takes the record.
- **Two or more fields get a type named `<FunctionName>Arguments`** (`CreateRoleArguments`), written above the function and exported only when another file needs it. Use an existing type when one fits, such as a Prisma or `packages/shared` type. React components keep their `Props` names.
- **One field can stay inline:** `{ children }: { children: ReactNode }`.

## Many props: group what belongs together

Past about five props, check what belongs together. A form library's field (`value`, `onChange`, `onBlur`, `ref`) goes in as one `field` prop, so the component stays free of the form library and works outside a form. Work out the data a component draws, such as option labels and which are disabled, in a plain function with its own test, and keep the JSX to drawing it. `TimeBox` is the example.

## One thing is one prop

Two or more booleans that describe one thing, such as `isDestructive` and `isAcknowledgement`, become one union-typed prop or field: `kind: 'confirm' | 'destructive' | 'notice'`. Booleans allow combinations that mean nothing.

## A component's logic goes in a hook

Flag a component with more than a line or two of logic before its `return` that doesn't move it into one exported hook made of concern hooks, as `.claude/skills/writing-hooks/SKILL.md` describes. A function in a component that returns JSX becomes a component.

## JSX in a variable becomes a component

A piece of JSX that a component places in more than one branch becomes its own component, not a variable. A piece used once is plain inline JSX. Don't build it into a variable first.

## Code stays flat

- **Check, return early, return the result last.** A function checks each reason to stop with its own `if` and returns the refusal there, then returns its result last. A ternary chooses between two values. It doesn't return a refusal or a result.
- **One level at a time.** In app code, lint refuses an `if` directly inside an `if`, and a function inside three others when all four have braces. Flag what it lets through there: an `if` in a loop inside an `if`, and callbacks stacked past one line each where some have no braces. Flag any nesting in a `.mjs` script or a program file in `apps/web/e2e/browser-review/`, which lint doesn't check. A one-line callback is fine.
- **Separate `if`s with braces**, in place of `else if`. For one action per case, prefer a lookup of functions to a `switch`.

## Where code lives

- **Private until shared.** A helper that one file uses stays in that file, unexported, and moves to its own file when a second file needs it. In `apps/web`, an item's private components, hooks and helpers go in its item folder, which only the files in that folder can import (ADR-0018).
- **Shared folders.** `apps/api/src/modules/` is for code that routes share (ADR-0021), so flag an endpoint's own service or data file there. Flag a file at the top of `routes/`, a folder in an area that is neither an endpoint nor `__test__/`, and a unit test tucked into a folder under `__test__/` (ADR-0019, ADR-0024). In `packages/shared`, a file goes straight into its subject's folder, not a new or nested one: `time/`, `venue/`, `staff/`, `rota/`, `account/` or `system/` (ADR-0025).
- **Thin routes.** A route file holds only its router config and, when the page needs route data, one wrapper that passes it as props to a page in its feature (ADR-0008). Page, layout, error and not-found components move out of the route file even when only that route uses them.
- **Wrappers that decide.** A local field component earns its place when the fields it covers are the same field with a different label, like Start and End. If it would need to switch on its props to choose the control, placeholder or layout, compose the shadcn parts inline instead (`docs/building-ui.md`).
