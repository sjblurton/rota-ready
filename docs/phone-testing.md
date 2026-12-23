# Testing a PR on the Owner's phone

Most people will use Rota Ready on a phone, so the Owner tests each PR on one. When the Owner asks for a link to a PR, you make it with `pnpm phone-test` and reply with the link, the sign-in and numbered test steps. The README's *Test a PR on your phone* says how it is set up.

## Make the link

1. Run `pnpm phone-test <pr>` from the main checkout, or `pnpm phone-test <pr> --wifi` when the Owner is on the home Wi-Fi and asks for it.
2. If it exits with an error, send the Owner its message and stop. Never work around it. In particular, when it says Cloudflare Access is not protecting the address, do not open the tunnel by hand and do not send the link: the seeded password is public and Draft with AI can spend money.
3. Run only one phone link at a time. Every link is served at the same address, so with two running, Cloudflare sends each request to one copy or the other at random: the page mixes files from both, some requests fail and it spins forever. `pnpm phone-test` refuses to start while another PR's link is running and names it. Run `pnpm phone-test:stop <that pr>` first, but only after the Owner is done with it. Never stop a link you didn't start.
4. The proxy runs from the main checkout, so every PR gets the current caching headers. Only a PR that changes `.github/scripts/phone-test-proxy.mjs` runs its own copy of it, so that change is what the Owner tests. A branch that is merely behind `main` gets `main`'s.

## What to reply

Send the Owner all three, in this order:

1. **The link**, as the command printed it.
2. **The sign-in**, as the command printed it. It is the seeded Owner, `dev@seeded.com` with the password `seeded`. The Owner also meets the Cloudflare Access login first, with their own email.
3. **Numbered test steps** for the PR, written for a phone. Take them from the PR's *Test it yourself* section, then change each one to what the phone shows: the screen name, the button to tap and what to see. Start at the sign-in. End with the step that proves the change, and say which seeded values trigger any rule.

Give the sign-in once more if the PR needs the Manager (`manager@seeded.com`, same password). A ticket seed's sign-in (`<issue>@seeded.com`) is not in the copy: the command seeds the busy Venue only.

The copy reaches no outside service except gov.uk's public Bank Holiday list. Draft with AI is off and email goes to the local mail inbox, so a test step that needs a real Claude call or a real email can't be done this way. Tell the Owner, and don't turn them on.

## Which PR is loaded

Every page of the link has a small black badge in the top-left corner, such as **PR #879**, and the page title starts with the same number. The proxy adds both to the page as it serves it, so the app itself doesn't change, and taps go through the badge. When the Owner tests PRs one after another, ask them to check the badge before the first step.

## While the Owner tests

The copy runs your PR's branch as it was when you started it. After you push a fix, stop it and start it again. The computer has to stay on and awake. The Owner's changes in the app are in the PR's own database, which `pnpm phone-test:stop <pr>` drops.

## Why the link never caches

Every PR is served at the same address, so a browser that has seen an earlier PR can keep its files: Vite marks its pre-bundled dependencies `immutable`, and the Owner's phone showed an earlier PR's styles until a private tab was used. The proxy in `.github/scripts/phone-test-proxy.mjs` answers every request with `Cache-Control: no-store` (replacing Vite's own, and dropping `ETag` and `Last-Modified`). On the first page load from a browser after the link starts, it also sends `Clear-Site-Data: "cache"` once and sets a small `phone_test_cache_cleared` cookie so it doesn't repeat. That clears only the cache, never cookies or storage, so the Owner stays signed in. Browsers act on `Clear-Site-Data` only over HTTPS, so the `--wifi` link relies on `no-store` alone: if an old PR's files are still showing there, use a private tab once. Safari on an iPhone may not honour `Clear-Site-Data: "cache"` either, so after the link switches PRs a private tab may still be needed there.

## When the Owner is done

Run `pnpm phone-test:stop <pr>`. It stops only what the start command recorded, removes the PR's copy and drops its database, then the link no longer works. If it says something is still running, run it again and tell the Owner if it persists. If it says a process id now belongs to something else, tell the Owner and don't use `--forget` yourself. Don't stop other processes by hand.
