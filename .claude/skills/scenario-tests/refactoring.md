# Refactoring a test file without losing coverage

Follow the rules in `SKILL.md`, and these steps.

1. **Baseline:** run only the target tests, with coverage scoped to the component folder:

   ```bash
   npx vitest run <dir> --testTimeout=30000 --coverage --coverage.include='<dir>/**' --coverage.exclude='**/*.test.tsx' --coverage.exclude='**/*.stories.tsx' --coverage.reporter=text --coverage.reporter=json-summary --coverage.reporter=json --coverage.reportsDirectory=<scratchpad>/baseline
   ```

   Add a `--coverage.include` for each component the tests drive outside `<dir>` (check the imports). Coverage slows tests, hence the longer timeout.

2. **Inventory:** list every assertion in the old file, mid-test ones too, with an ID: `B12: EVERY_MONTH default day shows 1`. Coverage numbers alone don't catch a dropped assertion.
3. **Refactor** into scenarios.
4. **Verify:** all tests pass. Rerun coverage into `<scratchpad>/after`. Per file, lines and branches are at least the baseline; better, diff the hit maps in `coverage-final.json` so nothing covered becomes uncovered. Map every inventory ID to the tests that now cover it. Report the before and after table, the mapping, and any assertions you de-duplicated.
