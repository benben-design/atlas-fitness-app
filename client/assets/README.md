# App Store / Play Store Source Assets

These are the **source** images for the app icon and splash screen, derived
from the Atlas logo. `@capacitor/assets` reads them and generates every
store-required size (20+ files) into the native `android/` / `ios/` projects.

> ⚠️ This folder is the *source of truth* for the store branding. The generated
> per-device files live inside `android/` / `ios/` and are regenerated — never
> edit those by hand.

## Files

| File | Size | Purpose |
|---|---|---|
| `icon-only.png` | 1024×1024 | App icon — the **torso symbol only**, centred on the brand background (text is dropped because it's illegible at small icon sizes) |
| `splash.png` | 2732×2732 | Launch splash — the **full logo** (symbol + ATLAS wordmark), centred |
| `splash-dark.png` | 2732×2732 | Same, for dark theme (Atlas is dark-only) |

## How these are made

Generated from `public/assets/square-logo.png` by
[`scripts/generate-brand-assets.mjs`](../scripts/generate-brand-assets.mjs):

```bash
node scripts/generate-brand-assets.mjs   # from client/
```

The script crops the torso symbol for the icon and centres the full logo for
the splash, both on the brand background `rgb(10,13,22)`. If you change the
logo, just re-run it.

## How to replace with fully custom art

Drop new PNGs into this folder using the **exact filenames above**
(icon 1024×1024 no transparency / no rounded corners; splash 2732×2732 with the
logo kept within the centre ~40%), then regenerate the store sizes from `client/`:

```bash
npx capacitor-assets generate          # all platforms
npx capacitor-assets generate --android  # one platform
```

> Note: `capacitor-assets generate` writes into `android/` / `ios/`, so it only
> works **after** those native projects exist (Phase 2 — `npx cap add android`).
