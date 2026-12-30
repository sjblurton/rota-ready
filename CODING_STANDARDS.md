# Coding standards

The judgement calls a reviewer checks in every diff. Each one comes from review comments that kept coming back. `AGENTS.md`, `docs/building-ui.md`, `docs/adr/` and `.claude/skills/scenario-tests/` also apply, and a rule that a lint or CI check enforces isn't repeated here.

## Fixed sets use named values

A value from a fixed set comes from the thing that defines the set:

- **A Prisma enum:** `ShiftResponse.pending`, `RotaStatus.draft`.
- **A shared zod enum:** `apiErrorCode.not_found`, which is `apiErrorCodeSchema.enum`.
- **A `const` object** for a set that exists only in one place, such as the variants of a badge.

A string literal is still fine in a test assertion, because there it checks what goes over the wire. It is also fine in a type position such as `Refused<'not_found'>`, where `typeof apiErrorCode.not_found` would only add noise.

## Use the library's own setup

Before writing glue, use the library's documented integration:

- `pino-http` for request logging
- `zodResolver` and the shared schemas for form validation
- shadcn components for UI
- Prisma for queries. Raw SQL is only for what Prisma can't express, such as row locks or copying one column into another. Name the function for what it does, and say in the PR what Prisma couldn't do.

Flag custom wrappers, scripts or helpers that redo what a dependency already does, and tests of a library's own behaviour.

## Every effect earns its place

Effects are a common source of bugs and hard to debug. Before accepting a `useEffect`, check whether the same result comes from rendering, an event handler, a route loader, a redirect or TanStack Query. React's [You Might Not Need an Effect](https://react.dev/learn/you-might-not-need-an-effect) goes through the cases.

An effect is right for keeping in step with something outside React, such as a timer, a browser event or a subscription. The PR says why each new one is needed. Flag one that doesn't.

## Every use of `document` gets questioned

Flag every use of `document` in React code, not only lookups, and ask for its reason. React usually has a better way:

- a ref, in place of finding an element (`useRef` for one, `useElementReferences` in `apps/web/src/lib/` for several);
- a React event handler, or a hook that owns the listener, in place of a hand-made listener on `document`;
- state or a query, in place of reading something off the page.

A use is fine when no React option can do the job, such as `document.activeElement` to return focus after a dialog, or `document.visibilityState`. The PR then says why. Lint already fails on a page-wide lookup such as `document.getElementById`.

## New state from old state

When the next value depends on the current one, pass the setter a function: `setOpen((wasOpen) => !wasOpen)`, not `setOpen(!open)`. `open` is the value from when the component last rendered, so two updates before the next render would both start from the same old value. Flag a setter whose argument reads its own state.

The function only works out the new value. If the handler also has to tell something else, look for a second copy of the same state and remove it.

## Looks by state get names

One either/or in a component's look stays inline. Past that, the states are named: a plain object for one state at a time, a layered `cva` for facts that affect each other, and one object when several elements ask the same question (`docs/building-ui.md`, **Looks by state**). Flag a question asked again on another element, or a chain of conditions moved into a variable or helper to get past lint.

## A component finds out where it is

A component that looks or works differently on a phone asks `usePhoneLayout` itself. Its parent doesn't pass `phone` or `isInBar`, because each new place would add another prop, and every parent has to get it right.

- **The same difference in two components** goes in one small component that both use.
- **Different parts on a phone and a computer**, not one difference: ask once and render one of two components, as `RotaPage` renders `PhoneRota` or `ComputerRota`. What both show is a shared component that each places. Flag a component that repeats `isPhone &&` or `!isPhone &&` down its JSX.
- **A difference the component can't find out**, such as whether it's in a dialog that already has a heading, can be one prop. Before adding a second, split the component, or let the parent pass the part that differs as `children`.
- **A fact about what is shown**, such as `isRemoved` or `hasShiftNeeds`, is a normal prop.

## A product component's props describe the product

A product component's props name the product concept, not a layout slot (`isBesideFields`, `main`/`second`) or a pass-through of HTML props (`ComponentProps<'button'>`). Flag a prop a parent sets only to arrange the component. The component decides its own layout (`docs/building-ui.md`, closed API). Styled building blocks, such as the dialog bricks in `src/components/dialog/` and atoms like `DayHeadButton`, are open on purpose and may pass an element's props through. The rule covers product components only.

## A dialog with one opener owns its open state

Flag a component that exists only to hold a dialog's open state, and a parent passing `open` or `onOpenChange` to a dialog that has one opener (ADR-0026, `docs/building-ui.md`, *Dialogs*).

## A render prop is named for its cell

A shared layout that needs something different in each repeated cell takes a render prop named for that cell, such as `renderDayHead(day)`, and passes it only the data. Flag a generic name (`render`, `children` as a function) or a prop that hands over the layout's own elements (ADR-0026).

## A confirmation uses the global confirm

A yes/no question before an action goes through the global confirm in `src/components/confirm-dialog/`. Flag a new dialog built only to ask one (ADR-0026, `docs/building-ui.md`, *Dialogs*).

## Comments

Challenge every comment in the diff: could a name, a smaller function, a structure or a test say this instead? The writer has to argue for keeping it. `.mjs` scripts, shell scripts and YAML workflows have their own rules, below.

In app code, comments should be very rare, and these kinds are the most likely to pass:

- an explanation of a regular expression
- `@ts-expect-error` with its reason
- `/** @deprecated Use X instead. */` on an export

Anything else is very unlikely to pass.

`.mjs` and shell scripts can be hard to follow, so:

- A new script starts with a few lines saying what it does, when it runs and how to use it.
- A PR that changes a script without those opening lines adds them. Scripts the PR doesn't change stay as they are.
- A script's test file (`*.test.mjs`) needs no opening lines, because its `describe` names say what it checks.
- A hard-to-read part has a note explaining it.
- Any other comment is challenged as in app code.

A YAML workflow has no comments, with one exception: a comment stays when a tidy-up of those lines would break security or ordering, and no test or check would catch it.

ADR-0027 has the reasons, and the separate rule for migrations.

## Build what the ticket uses

Every helper, option, script and config line in the diff is used by the ticket's behaviour or its tests. Flag anything a reviewer would ask "do we need this?" about: speculative parameters, unused exports, a dependency nothing imports, or a check script for something CI or Playwright already covers.

## The same control sits in the same place

When a diff adds a control to several screens, or to a screen whose siblings already have it, put the screens' screenshots side by side, at computer and phone width. It has the same position, wording and look on each. Flag a difference that the ticket doesn't ask for.

## A changed journey test moves to the scenario pattern

A diff that changes an old test in `apps/web/e2e` moves that test to *Scenarios* in `.claude/skills/scenario-tests/playwright.md`. Lint checks only for a `when` inside a `when`, and allows those an old file already had, so read the changed test against the whole section. Tests the diff doesn't change stay as they are.

## Function arguments

- **Two parameters of the same primitive type become one object.** Two strings, two numbers or two booleans compile in the wrong order, wherever they sit in the list. A database client or transaction stays the first positional value and the rest go in the object: `findRole(db, { venueId, id })`. A function whose parameters a library or the language sets, such as a sort's compare function, keeps them.
- **Different types are a judgement call.** A string and a number, or a string and an object, can stay separate. Use an object when it makes the call easier to read.
- **Pass an id as a string named for what it identifies.** `venueId: string`, not `venue: { id: string }`. A function that uses more of the record takes the record.
- **Two or more fields get a type named `<FunctionName>Arguments`** (`CreateRoleArguments`), written above the function and exported only when another file needs it. Use an existing type when one fits, such as a Prisma or `packages/shared` type. React components keep their `Props` names.
- **One field can stay inline:** `{ children }: { children: ReactNode }`.

## Many props: group what belongs together

Past about five props, check what belongs together. A form library's field (`value`, `onChange`, `onBlur`, `ref`) goes in as one `field` prop, so the component stays free of the form library and works outside a form. Work out the data a component draws, such as option labels and which are disabled, in a plain function with its own test, and keep the JSX to drawing it. `TimeBox` is the example.

## One thing is one prop

Two or more booleans that describe one thing, such as `isDestructive` and `isAcknowledgement`, become one union-typed prop or field: `kind: 'confirm' | 'destructive' | 'notice'`. Booleans allow combinations that mean nothing. #827 audits the existing code.

## A component's logic goes in a hook

Flag a component with more than a line or two of logic before its `return` that doesn't move it into one exported hook made of concern hooks, as `.claude/skills/writing-hooks/SKILL.md` describes. In #889, `RolesPhoneList` held the open Role's state, the leave guard and the focus return inline, with a `rows()` function that returned JSX. The logic belongs in a hook, and `rows()` in a component.

## JSX in a variable becomes a component

A piece of JSX that a component places in more than one branch becomes its own component, not a variable. `const list = (<ul>…</ul>)` placed by two `return`s hides what each branch renders. In #792, `BankHolidaysThisWeekAlert` built the list into a variable and two branches placed it. Each branch now renders `<BankHolidayList />`, which lives in its own folder beside the alert (ADR-0018). A piece used once is plain inline JSX. Don't build it into a variable first.

## Code stays flat

- **Check, return early, return the result last.** A function checks each reason to stop with its own `if` and returns the refusal there, then returns its result last. A ternary chooses between two values. It doesn't return a refusal or a result.
- **One level at a time.** Flag an `if` inside an `if`, and a function inside three others. Return early for the case that stops, and move the inner part into a named function. In #1309, the end of a draft sat two `if`s down and became `sendFinishedDraft`, and a function inside three others became `createDraftProposals`.
- **Separate `if`s with braces**, in place of `else if`. For one action per case, prefer a lookup of functions to a `switch`.

## Where code lives

- **Private until shared.** A helper that one file uses stays in that file, unexported, and moves to its own file when a second file needs it. In `apps/web`, an item's private components, hooks and helpers go in its item folder, which only the files in that folder can import (ADR-0018). In `apps/api`, each endpoint's controller, service and data files go in its endpoint folder, which only its feature's router, the dev seed and the ready-made Venue can import from outside (ADR-0019). Tests of the whole endpoint go in the folder's `__test__/`, a unit test of one file sits beside that file, matched on the part of its name before the first dot (`draft-prompt.test.ts` and `draft-prompt.caps.test.ts` beside `draft-prompt.ts`), and any other code file goes in `service-utils/`, `controller-utils/` or `data-utils/`, named for the layer that uses it (ADR-0024). The same placement applies to every test under `apps/api/src`, in `modules/`, `contracts/`, `dev-seed/`, `ready-made-venue/`, `dev-tools/` and `lib/` too (ADR-0024). In `packages/shared`, only `index.ts` sits in `src/`: every other file goes in its subject's folder (`time/`, `venue/`, `staff/`, `rota/`, `account/`, `system/`), with each unit test beside the file it is named for (ADR-0025).
- **Thin routes.** A route file holds only its router config and, when the page needs route data, one wrapper that passes it as props to a page in its feature (ADR-0008). Page, layout, error and not-found components move out of the route file even when only that route uses them.
- **Wrappers that decide.** A local field component earns its place when the fields it covers are the same field with a different label, like Start and End. If it would need to switch on its props to choose the control, placeholder or layout, compose the shadcn parts inline instead (`docs/building-ui.md`).
