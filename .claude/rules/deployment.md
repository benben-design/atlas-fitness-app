# Deployment

## Hosting — Vercel

One Vercel **project** with **two separate deployments**, each pointing to a different root directory within the same repo:

| Deployment | Root directory | What it serves |
|---|---|---|
| Client | `client/` | Vite-built React SPA |
| Server | `server/` | Express API (Node.js) |

Both deployments are connected to the same GitHub repo (`main` branch). Pushing to `main` should trigger both, but the client deployment sometimes lags or requires a manual redeploy from the Vercel dashboard if CSS/frontend changes aren't appearing on the live site.

**If a frontend change works on localhost but not on the web:** go to the Vercel dashboard, find the client deployment, and trigger a manual redeploy.

## Database — Neon (PostgreSQL)

PostgreSQL is hosted on [Neon](https://neon.tech). The server reads connection details from environment variables set in the Vercel server deployment (same vars as `server/.env`):

```
DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD
```

All migrations must be run manually against the Neon database (not a local DB) when deploying schema changes. Run them in the order defined in `database/` — see `setup.md` for the full migration order.

## Environment variables

- **Server deployment**: set in Vercel dashboard for the server deployment — mirrors `server/.env`
- **Client deployment**: set `VITE_API_URL` to the live server deployment URL (e.g. `https://fitness-app-server.vercel.app`)
