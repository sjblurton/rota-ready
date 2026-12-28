# React component and hook tests

Read `SKILL.md` first: its rules apply here, and *Which layer a new test goes in* says whether to write one at all.

Vitest and testing-library.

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
