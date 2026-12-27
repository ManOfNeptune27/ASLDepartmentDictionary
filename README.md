# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project in the current directory
npx sv create

# create a new project in my-app
npx sv create my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

### Local database setup

The dictionary reads signs from the shared Turso database. Before starting the app, copy `.env.example` to `.env` and set `TURSO_URL` and `TURSO_AUTH_TOKEN` using the connection details from the Turso dashboard.

In PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env`, replace the example values with your Turso database URL and auth token, then restart the dev server. Do not commit `.env` or share its contents; it contains private credentials.

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Admin base route

This project now includes a starter admin form for teachers at `/admin`.

### Teacher access

- Login route: `/login`
- Admin route protection: `/admin` redirects to `/login` when not authenticated
- Logout route: `/logout`
- Teacher accounts are stored in the `teachers` table. There is no default login.
- Set `ADMIN_USER` to the username that may add and remove teacher accounts.
- Sessions are stored in `teacher_sessions` and last 8 hours. Five failed sign-ins for one username from one address are blocked for 15 minutes.

- Route UI: `src/routes/admin/+page.svelte`
- Server action + validation: `src/routes/admin/+page.server.ts`

### What it does now

- Accepts sign metadata (`word`, `gloss`, `books`, `unit`, parameters)
- Supports book selection from: Signing naturally, True Way ASL, MISCELLANEOUS
- Provides a multi-select unit/category picker with an `+ Add a new unit` option for easier teacher input
- Accepts a GIF upload (`image/gif` only)
- Validates all required fields server-side
- Warns when a submitted word already exists in another book/unit to help avoid duplicates
- Returns a success message and payload preview

### MySQL handoff point

Inside `src/routes/admin/+page.server.ts`, use the `submission` object in the action to insert into MySQL.

Example shape currently available:

- `word`
- `gloss`
- `books`
- `unit`
- `handshape`
- `location`
- `movement`
- `palmOrientation`
- `nonManualSignals`
- `gifFileName`
- `gifSize`
- `submittedAt`