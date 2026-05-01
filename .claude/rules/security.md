# Security

- All database queries use parameterized statements via `pg` — never interpolate user input into SQL strings
- CORS is configured in `server/index.js` via the `cors` middleware — review allowed origins before deploying
- Environment variables (DB credentials, port) are loaded via `dotenv` and must never be hardcoded; use `server/.env.example` as the template
- The Vite dev proxy (`/api/*` → `http://localhost:3001`) is development-only — production deployments need a real reverse proxy or same-origin setup
- Auth uses two httpOnly cookies: an **access token** (15-minute expiry) and a **refresh token** (7-day expiry); no tokens are stored in `localStorage`
- `authFetch` in `client/src/lib/api.js` sends `credentials: 'include'` so cookies are attached automatically; on 401 it queues a refresh and retries the original request
- `JWT_SECRET` must be set in `server/.env` — it is required for all auth routes to work
- `requireAuth` middleware validates the access token from the cookie and attaches `req.user` — never trust user-supplied IDs from the request body for ownership checks
