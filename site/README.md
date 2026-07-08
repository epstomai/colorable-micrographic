# Design + Color Lab — Static Site

Zero-build static site hosting two tools:

- **Micrographic Design Generator** (`/micrographic/`) — seeded industrial SVG poster
  generator, extracted verbatim from the Micrographic 1.0.0 Tauri app and running in
  pure browser mode (native file/library features degrade gracefully to browser
  download; no runtime dependencies).
- **Color Palette Generator** (`/palette/`) — a dependency-free WCAG contrast tool
  (a port/expansion of jxnblk/colorable): live N×N contrast matrix, AA/AAA badges,
  hex + color-picker + HSL editing, presets, JSON import/export, shareable URLs.
- **Colorable UI Palette Picker** (`/colorable/`) — a palette board for picking
  component (control) color pairings, grown from a two-color base. Random ports
  the colorable.jxnblk.com rule verbatim (uniform random base + hello-color
  derived text); "+ Add color" extends the pair along hello-color's own ladder
  (3 rotated hues, then interior base→text scale steps, then chained hello
  derivations). Every ordered fg/bg pairing above the chosen WCAG level
  (AA Large/AA/AAA/All) is a pickable tile with mock UI controls, Copy CSS, and
  shareable `?colors=` URLs.

Everything is plain HTML/CSS/JS. No framework, no build step, no network calls, no CDNs.

## Deploy to Vercel

This whole `site/` folder is the deploy root. It contains no build step, so Vercel
serves it as static files directly.

### Option A — Dashboard (import a Git repo)

1. Push this project to a Git provider and import it in [Vercel](https://vercel.com/new).
2. **Root Directory** → `site`
3. **Framework Preset** → **Other**
4. **Build Command** → leave empty
5. **Output Directory** → leave empty (the `site` root is served as-is)

### Option B — Vercel CLI

```bash
npm i -g vercel        # if not already installed
cd site
vercel                 # preview deploy
vercel --prod          # production deploy
```

Running the CLI from inside `site/` makes it the project root automatically.

`vercel.json` enables `cleanUrls`, so `/micrographic` and `/palette` resolve without
the `index.html` suffix.

## Local preview

From the repository root:

```bash
npx serve site
# or
python -m http.server 4321 --directory site
```

Then open the printed URL (e.g. `http://localhost:4321`).

## Structure

```
site/
  index.html          Site hub / landing page
  vercel.json         Static hosting config (cleanUrls)
  micrographic/       Micrographic Design Generator
    index.html        (adds a ↩ HOME link; app.js + styles.css are byte-verbatim)
    app.js
    styles.css
  palette/            Color Palette Generator
    palette.html      the app  (index.html redirects here, preserving ?colors)
    palette.js
    palette.css
    contrast.js       dependency-free WCAG engine (window.Contrast)
    index.html
  colorable/          Colorable Contrast Demo (reuses ../palette/contrast.js)
    index.html
    colorable.js
    colorable.css
```

> Note: the parent repository also contains `Micrographic_1.0.0_aarch64.dmg` and an
> `extracted/` recon/extraction workspace. Those are **not** part of the deploy — only
> the `site/` folder is served. If you commit this to Git, ignore the DMG and
> `extracted/` to keep the repo lean.
