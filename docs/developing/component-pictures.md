# Component pictures

This page is for developers who add or change a shadcn component, one of the basic building blocks such as a button. It explains how a change to one shows in the pull request (PR) as pictures.

Each component in `apps/web/src/shadcn/components/ui/` has a picture in `apps/web/e2e/__screens__/components/`. CI takes and commits them with the [key screens](key-screens.md#what-ci-does).

## Add a sample

A sample shows one component with the variants and states we use, such as a disabled button.

1. Add `apps/web/e2e/component-pictures/samples/<name>.tsx`. A test fails for any component without one.
2. If it opens, like a dialog or a tooltip, add it to `openedComponents` in [`components.screens.ts`](../../apps/web/e2e/components.screens.ts).
3. Push. CI's first run writes the picture.

A sample may use other components, so a change to the button also changes the picture of anything that contains one.

## Where the samples live

[The samples' page](../../apps/web/e2e/component-pictures/index.html) is served only by the development server, so it isn't in the production build. Its text is plain English, with no translation.

The styles of the production build do include any class the samples use. So use a class the app already uses, or an inline `style`.

## What counts as a change

The pictures show the computer styles. Colours are compared more strictly than on the key screens, so a slightly different grey shows too.

To try the samples on your computer without comparing them:

```sh
pnpm --filter @rota-ready/web screens --ignore-snapshots components
```

Don't commit pictures from your computer, as its fonts differ from CI's.
