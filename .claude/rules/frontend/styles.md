# Styles

- **CSS Modules** for all component styles — each component has a co-located `*.module.css` file; no global class collisions
- **Design tokens** (colors, spacing, typography, shadows, transitions) live in `client/src/styles/global.css`
- To retheme the app, change `--color-accent` in `global.css`
- **Fonts:** Bebas Neue (headings/display), DM Sans (body) — loaded via Google Fonts in `client/index.html`; do not import them elsewhere
- Responsive layout is handled via `max-width` constraints and viewport meta tag — no CSS framework