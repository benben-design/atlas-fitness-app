# Testing

No test suite or lint commands are configured yet.

When adding tests, the natural split is:
- **API/integration tests** in `server/` against the real PostgreSQL database (not mocks)
- **Component tests** in `client/` with Vite-compatible tooling (e.g. Vitest + React Testing Library)