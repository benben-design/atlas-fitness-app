# Security

- All database queries use parameterized statements via `pg` — never interpolate user input into SQL strings
- CORS is configured in `server/index.js` via the `cors` middleware — review allowed origins before deploying
- Environment variables (DB credentials, port) are loaded via `dotenv` and must never be hardcoded; use `server/.env.example` as the template
- The Vite dev proxy (`/api/*` → `http://localhost:3001`) is development-only — production deployments need a real reverse proxy or same-origin setup
- JWT tokens are signed with `JWT_SECRET` (7-day expiry), stored in `localStorage`, and sent as `Authorization: Bearer <token>`; the `/api/auth/me` endpoint validates them on page load
- `JWT_SECRET` must be set in `server/.env` — it is required for auth routes to work at all