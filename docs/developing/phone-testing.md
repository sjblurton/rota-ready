# Test a pull request on your phone

This page is for developers who want to try a pull request (PR) on a real phone before merging it. By the end you'll have a web address that runs the PR's copy of the app, with a made-up pub to sign in to.

A phone shows things a computer doesn't, so it's worth doing for any change to a screen.

## Before you start

You need:

- a computer running Linux, [set up to run the app](run-it-yourself.md), with Supabase started by `pnpm db:start`
- the [GitHub command line](https://cli.github.com/), signed in

To open the link away from home you also need your own domain on Cloudflare. Run this once and follow what it says:

```sh
pnpm phone-test:setup
```

It asks you to install `cloudflared` and log in, then creates a tunnel: a route from a web address to your computer. Next it tells you how to set up Cloudflare Access, a login page that lets only your email through, and waits while you do that in Cloudflare's dashboard. Last, it saves three settings to `.env`.

## Make the link

From your main copy of the repo, run one of these:

```sh
pnpm phone-test <pr>          # anywhere, behind Cloudflare Access
pnpm phone-test <pr> --wifi   # at home, on your own Wi-Fi
```

The command prints the link and the sign-in, `dev@seeded.com` with the password `seeded`. Away from home, Cloudflare asks for your email first.

A `--wifi` link has no login page in front of it, so anyone on your network can open it. If the command picks the wrong network address, set `PHONE_TEST_WIFI_ADDRESS` in `.env`.

The PR must be open. Only one link can run at a time, because they would all share one address.

## Check which PR you're looking at

A small black badge in the top-left corner shows the PR's number, such as **PR #879**. The browser tab's title starts with it too.

If you see an earlier PR's screens, open the link in a private tab. An iPhone may need this each time you switch PR.

## What the copy can and can't do

The command makes a second copy of the code, from the PR's branch, and a database of its own, so your own app and data aren't touched.

It never uses the live database or sign-in service, and stops if your settings point there. Draft with AI is off, so nothing costs money. Emails go to the local test inbox on your computer, which your phone can't open.

The password is in this public repo. So before it shows a tunnel link, the command checks from outside that Cloudflare Access is in front of it. If it isn't, you get an error and no link.

The link runs the branch as it was when you started. After a new commit, stop it and start it again. Your computer has to stay on and awake.

## Stop it

```sh
pnpm phone-test:stop <pr>
```

This stops the servers it started, removes the copy of the code and deletes its database. An account you signed up on the link stays in your local sign-in service.

Your computer gives each running program a number. If the command says one of those numbers now belongs to another program, it keeps everything. Check that the old server has stopped, then run the command again with `--forget`.
