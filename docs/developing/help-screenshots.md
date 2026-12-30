# Help screenshots

This page is for developers changing a screen that a help page shows. It explains where the help pages' pictures come from.

Read the [rules for help pages](../help-pages.md) before you add or change one.

Each help page has a suite in [`apps/web/e2e/help/`](../../apps/web/e2e/help) that takes its pictures. The same rules say which pictures a page has, and how the steps are ringed.

The pictures are in `apps/web/e2e/__screens__/help/`, and the help pages show those files. So a picture CI commits is the one people see after the next deploy.

CI takes and commits them as it does the [key screens](key-screens.md#what-ci-does). To have pictures for a new page before CI runs:

```sh
pnpm --filter @rota-ready/web screens --update-snapshots=changed help/
```

CI may replace them, because its machine draws text a little differently.
