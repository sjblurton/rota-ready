# Run it yourself

This page is for developers who are new to Rota Ready. By the end you'll have the app running on your computer, signed in to a made-up pub with weeks of rotas in it.

Everything runs on your computer, so you don't need an account with any hosted service.

## Install the tools

- [Git](https://git-scm.com/), to copy the code.
- [mise](https://mise.jdx.dev/), which installs the right versions of two tools: Node, which runs the code, and pnpm, which installs its packages.
- [Docker](https://docs.docker.com/get-started/get-docker/), which runs programs in sealed-off boxes called containers. Here it runs Supabase on your computer. Supabase provides the database and sign-in. On Linux with Docker Desktop, run `docker context use desktop-linux` once.

## Start the app

1. Copy the code and go into its folder:

   ```sh
   git clone https://github.com/sjblurton/rota-ready.git
   cd rota-ready
   ```

2. Install Node and pnpm, at the versions in `mise.toml`:

   ```sh
   mise trust && mise install
   ```

3. Install the packages:

   ```sh
   pnpm install
   ```

4. Copy the example settings file. Its values already match your local Supabase.

   ```sh
   cp .env.example .env
   ```

5. Start Supabase. The first run downloads it, so it takes longer.

   ```sh
   pnpm db:start
   ```

6. Create the database tables. The files that describe each change to them are called migrations.

   ```sh
   pnpm db:migrate
   ```

7. Seed the database, which means filling it with made-up data, and start the app:

   ```sh
   pnpm dev:seed
   ```

The app has two parts: the web app you see, and the API, the server behind it. When both are ready, the terminal shows the email addresses and password to sign in with. It also shows the web app's address, http://localhost:5173.

The API's documentation is at http://localhost:5173/api/docs. There's also a description of the API that other programs can read, in a format called OpenAPI, at http://localhost:5173/api/openapi.json.

`pnpm dev:seed` won't start if the app is already running. To start the app again without changing your data, run `pnpm dev`.

## Sign in to the busy Venue

A Venue is one pub or restaurant. The seed makes one called The Red Lion, and an Owner who runs it.

1. Open http://localhost:5173.
2. Choose **Log in**.
3. Log in as `dev@seeded.com` with the password `seeded`. You land on The Red Lion's rota.

[What the busy Venue holds](../../README.md#what-the-busy-venue-holds) lists what you'll find there. A Manager is somebody the Owner lets see or change some of the rotas. To sign in as one, see [Reseed the busy Venue](../../README.md#reseed-the-busy-venue).

## Sign up as a new Owner

This shows you what somebody new to the app sees. Log out first if you're signed in.

1. Open http://localhost:5173 and choose **Start free** or **Sign up**.
2. Create an account with any email address. The app shows **Check your email**. No real email is sent: it arrives in [the local inbox](../../README.md#read-the-emails-the-app-sends).
3. Open the link in that email. It signs you in and asks for your Venue's name and timezone.

## See what happens when things go wrong

Follow these steps in order, after the ones above.

1. Choose **Log out**. Sign up again with a different email address, but don't open the link in the email yet.
2. Go to http://localhost:5173 and choose **Log in**. Log in with the new address. The app shows **Confirm your email first**.
3. Choose **Resend the email**. A second email arrives in the local inbox.
4. Open the link in the first email. It shows **That link has expired**, because the second email replaced it.
5. Open the link in the second email. It signs you in.
6. Choose **Log out**, then open the same link again. It shows **That link has expired**, because a link only works once.
7. Choose **Log in**, then **Forgot password?**. Enter the new address and choose **Send reset link**. That email arrives in the local inbox too.
