# Web Vitest tests

Read `SKILL.md` first: its rules apply here.

## Whether to add one

- Unit and integration tests are for edge cases and logic with many cases (regexes, parsing, date and time maths, ranking, matching, sums). On the front end, add one only for logic that's hard to check by hand (grid layout) or depends on time passing ("No reply"). API tests and Playwright cover everything else.
- Before adding a web unit or `renderHook` test, check the journey doesn't already drive the code. If you can name the journey step, don't add it, and put that name in the PR body. If not, add a journey step for the Owner's path, or a unit test when a step would be slow or awkward. The same goes for a branch the journey misses.
- The CI report's _Web (journey)_ line gives the journey's total, and the run's `journey-coverage` download shows each file (`docs/developing/coverage.md`).
- Never delete an existing test on a guess: check the file's journey coverage first.

## Writing one

Vitest and testing-library.

- **Node or jsdom:** name a test `*.dom.test.ts(x)` only when it needs [a DOM](../../../docs/developing/run-the-tests.md#a-web-test-that-needs-a-dom), and when it renders, call `cleanup` from `@testing-library/react` in its `afterEach` (Vitest has no globals here).

- **`user`:** `let user: ReturnType<typeof userEvent.setup>;` in the outermost scenario that interacts, `user = userEvent.setup()` in its `beforeEach`.
- **Fake timers:** with `vi.useFakeTimers({ shouldAdvanceTime: true })`, use `userEvent.setup({ advanceTimers: vi.advanceTimersByTime })`, or each keystroke waits on the fake clock in real time (about 40% of runtime idle).
- **Timeouts:** each `beforeEach` has its own `hookTimeout` (10 s), and only the `it` body counts towards `testTimeout` (5 s), so heavy interaction belongs in `beforeEach`.
- **Waiting:** settle async state in `beforeEach` (`await screen.findBy…`, `await waitFor(…)`) so `it` can use synchronous `getBy` and `queryBy`.
- **Settle before acting:** wait for a button that re-enables asynchronously (Save after fixing validation) to be enabled before clicking it. Faster runs expose races that slow runs hide.
- **Removal:** `waitForElementToBeRemoved` also proves the element was there. It throws if it's already gone, so start it before the interaction and await it after:

  ```ts
  beforeEach(async () => {
    const errorRemoved = waitForElementToBeRemoved(screen.getByText('Name is required'));
    await user.type(screen.getByLabelText('Name'), 'Alice');
    await errorRemoved;
  });
  it('removes the required error', () => {
    expect(screen.queryByText('Name is required')).not.toBeInTheDocument();
  });
  ```

- **Mocks:** if an outside boundary really must be stubbed, `vi.mock(…)` is hoisted and stays in each test file, with return values set in that file's top-level `beforeEach`.
- **Over the file budget:** split by area into self-contained `Component.<area>.test.tsx` files (`.dom.test.tsx` when they need a DOM), each with its own setup and mocks. Shared data (fixtures, base payloads) can go in `Component.fixtures.ts`.
