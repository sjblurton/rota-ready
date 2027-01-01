# How the API is built

This page is for anyone curious about the code behind Rota Ready's API, the server the web app talks to. You'll see why each endpoint has one contract, where its code lives and why I moved it there.

## One contract for each endpoint

An endpoint is one thing the web app can ask the API to do, such as renaming a Role. A Role is a job like chef.

On many projects I've worked on, one side changed something and the other didn't know until it broke. The router, the code that sends each request to its function, doesn't tell you what goes in and out. You have to read through the functions. And API docs written beside the code slowly drift from it.

Here, each endpoint declares [one contract](../adr/0020-endpoint-contracts-drive-mounting-parsing-and-docs.md): its address, who may use it, what it takes, what it returns and which errors it can give. The API uses it to set up the address, check the request and [write the API docs](../../apps/api/src/contracts/docs/openapi-document.ts). You can [read those docs](https://rotaready.dev/api/docs).

The contract is built from Zod schemas, which describe the shape of data, and the web app uses the same schemas. If I rename a badly named field, the type errors, places where the code no longer matches, lead me through everything to fix. The address itself isn't shared yet, so the web app [still writes it by hand](https://github.com/sjblurton/rota-ready/issues/1356).

## The way through a request

Each endpoint has its own folder. This is the one for Draft with AI:

```
draft/
  draft-contract.ts      what goes in and out
  draft-controller.ts    passes the request on, and the answer back
  draft-service.ts       the rules of this app
  draft-data.ts          database queries
  service-utils/         the service's helpers
    draft-prompt.ts
    draft-prompt.test.ts
    ...
  __test__/              tests of the whole endpoint
```

A request is checked against the contract, then goes to the controller, which calls the service, which uses the data file.

Keeping them apart makes each part easier to swap: the database code, the front end, or Express, the library that handles web requests. The business logic is the part to keep. The front end is React now, but the API is its own thing. If there were performance problems, there might be a day for Flutter, Angular or plain JavaScript.

Easier isn't free. No service queries the database or imports Express, but some still [import Prisma's types and open transactions through it](https://github.com/sjblurton/rota-ready/issues/1237). Prisma is the library the app uses to talk to the database.

## How the folders changed

At first the code was flat, with [one rota file](../adr/0010-api-feature-folders-with-layers.md) and one test file for it. The test file grew long and slow. Split up, its parts can [run side by side](../../apps/api/__test__/global-setup.ts), and each is named after what it tests.

The rota service was a dump. Anything could go in it, so its name told you nothing: `rota-service.ts` [reached 555 lines](../adr/0019-api-one-private-folder-per-endpoint.md). Split up but still flat, one folder would soon have held a hundred files.

So each endpoint got a folder. Code that endpoints share lives in [`modules/`](../adr/0021-api-routes-and-modules.md), named for the job it does.

Helpers moved out of the service into files with good names. Then any code could use them, so lint rules, checks that run on the code, keep them private. [Other endpoints can't import them](../../packages/eslint-config/src/rules/private-children.ts), and [the controller and data files can't use them](../../packages/eslint-config/src/rules/no-other-layer-utils.ts).

It's like a family: the parent at the front, its [children in a folder below](../adr/0024-api-endpoint-folders-hold-four-files-and-helper-folders.md). Small tests sit beside the file they test, and tests of a whole endpoint have a folder of their own.

## What my first attempt got wrong

I aimed for 100% test coverage, where the tests run every line, with the back end faked. That covered up errors. Now API and browser tests use a real back end, with [a real database](../../apps/api/__test__/global-setup.ts) running in Docker, a tool that runs programs in sealed-off boxes called containers.

## Mostly, it's for reviewing fast

I'm just one man on this project, reviewing code an AI wrote. I don't want to spend 10 minutes working out what's going on.

So services are split into small files and functions, which are easier to test and to find bugs in. A name like "is a good day for a day off", with a list of yes-or-nos under it, beats a pile of `if`s where you're asking what it's trying to achieve.

The main reason for the folders is finding your way round, and "to stop the AI just keep throwing code wherever it wants". A lint rule [refuses a stray code file](../../packages/eslint-config/src/rules/endpoint-folder-holds-only-layers.ts) in an endpoint's folder.

When I spot the same mistake over several files, that's when a rule starts. Rules kept in lint hold better than a longer prompt. The longer a prompt, the more likely something gets missed, the same as a person, who can only hold so many rules in their head.

[Where the code lives](../developing/code-layout.md) maps the rest of the repo.
