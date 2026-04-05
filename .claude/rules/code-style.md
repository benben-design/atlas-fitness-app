# Code Style

- All files use ES modules (`import`/`export`) — both `server/` and `client/` have `"type": "module"` in their `package.json`
- Use clear section-divider comments (`// ─────────────────────`) to separate logical blocks within longer files
- Callbacks for cross-component interaction follow the `on<Event>` naming convention (e.g. `onMuscleClick`, `onClose`)
- No state management libraries — use local React state only; lift state to the nearest common ancestor