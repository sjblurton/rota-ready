# Where a test goes

This page is for developers adding a test. It lists the test seams, which are the places a test can get at the app, and what to test at each.

Start with the HTTP API, the default place for a new test. For what a person sees in the web app, start with [the journey](run-the-journey.md). The [test rules](../../.claude/skills/scenario-tests/SKILL.md) say how to write one.

| Seam | What to test there | How |
| --- | --- | --- |
| HTTP API | Almost all behaviour, including sign-in failures, and that asking for another Venue's data gets "not found" (a 404) | Vitest, the test runner, sends requests to `createApp`, the function that builds the API, with a real Postgres database |
| Email | Who was and wasn't sent one, and which link they got. A Free Venue sends Staff Members nothing | Emails are kept in memory. A test moves a Venue to Pro in the database, since no API does yet |
| Clock | Upcoming and started Shifts, "No reply", and the clock changes in March and October | API tests run at a fixed time, and set another when they need one. Web and shared tests pass the time in |
| Row locks | Two requests racing to change the same record, such as a Staff Member or Rota | A second database connection holds the lock while the request waits for it. `apps/api/__test__/test-app.ts` has the helpers |
| Draft with AI | What the app does with replies from Claude, the AI model that drafts Shifts | A scripted stand-in replies instead of Claude |
| Shared logic | Which week a Shift belongs to, Shift times across clock changes, and date formatting | Vitest unit tests in `packages/shared` |
| Journey | What a person does, one area at a time, through the whole app | Playwright, which drives a real browser |
| Key screens | Screens a reviewer should see change | [Pictures](take-screen-pictures.md) that show before and after in the pull request |
| Migrations (changes to the database's tables) | That the running API still works with them | [CI's jobs](ci.md#the-jobs) |

No test result may depend on the day it runs.

## What the tests are for

- keep `main` deployable, because merging deploys
- make refactoring safe
- protect the risky rules: who can see which Venue, clock changes, who is notified, and row locks
- show what the user sees
- stay fast and give the same result every time, with CI, the checks on each pull request, under 5 minutes
- make the right place for a new test obvious

## What gets faked

API tests fake only the things outside the app, such as email, the clock, Claude and the keys that sign people in. They never fake our API, database or access checks. A journey test fakes an answer from our API, or drops the connection, only to reach a case it can't reach otherwise, such as an error or a slow reply.

## Journey tests

- A file that needs a User or Venue makes its own, so files run side by side and one failure doesn't skip the others.
- It sets up through the API whatever it isn't testing.
- It runs on the real date, and plans Shifts two weeks ahead so none starts during a run.
- Variations of one rule belong in API tests.
