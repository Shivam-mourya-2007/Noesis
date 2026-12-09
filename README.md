# NOESIS — Video Editing Agency Multi-Page Site

Modular, typed, and resilient multi-page site for NOESIS with an SVG viewBox zoom-through intro animation and Vite MPA architecture.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Run strict TypeScript type check
npm run typecheck

# Build for production
npm run build

# Preview production build
npm run preview

# Regenerate wordmark data from font
npm run wordmark
```

## Multi-Page Architecture (MPA)

NOESIS is built as a multi-page Vite application with individual HTML entry points:

- `/`: Home landing page with the full writing intro animation, forward zoom transition, and light home reveal.
- `/work/`: Selected video editing portfolio and project cuts.
- `/about/`: Agency philosophy, craft, and capabilities.
- `/contact/`: Inquiries and direct agency communication.

All non-home pages bypass the intro animation and immediately render the light layout with the shared responsive header component.

## Project Structure

```
noesis/
├── index.html                   # Home entry point (loads intro)
├── work/index.html              # Multi-page via Vite MPA
├── about/index.html
├── services/index.html
├── faq/index.html
├── contact/index.html
├── public/                      # Static assets: favicon.svg, media/, models/
├── content/                     # Agency-editable data
│   ├── site.json                # Global site metadata (agency name)
│   └── work/                    # Project items
├── scripts/
│   └── build-wordmark.ts        # CLI tool extracting font outlines & generating brush masks
├── docs/                        # Architecture and agency documentation
├── src/
│   ├── pages/
│   │   ├── home/                # home.ts, home.css
│   │   ├── work/                # work.ts, work.css
│   │   ├── about/               # about.ts, about.css
│   │   └── contact/             # contact.ts, contact.css
│   ├── features/
│   │   └── intro/               # config/, data/, engine/, types.ts, intro.css
│   ├── components/
│   │   └── header/              # header.ts, header.css (shared site navigation)
│   ├── lib/                     # Shared utilities and helpers
│   ├── styles/
│   │   ├── tokens.css           # Design tokens (colors, fluid typography, spacing)
│   │   ├── fonts.css            # @font-face definitions for Black Ops One and Inter
│   │   └── base.css             # CSS reset, shared buttons, and .sr-only utility
│   ├── assets/
│   │   └── fonts/               # BlackOpsOne-Regular.ttf, Inter-Variable.woff2, and OFL.txt
│   └── vite-env.d.ts            # Client environment type definitions
├── vite.config.ts               # Vite configuration with MPA rollup inputs
├── tsconfig.json                # Strict TypeScript configuration
└── package.json                 # Scripts and dependencies
```

## Content & Editable Data

- `content/site.json`: Global site configuration (e.g. `{ "name": "NOESIS" }`).
- `content/home.json`: Home navigation links, hero badge/headline/subtitle, CTA labels/links, and stats (`value`, `suffix`, `label`).
- `content/clients.json`: Client logo strip list (`name`, `logo`, optional `href`). **Important:** The 8 placeholder wordmark SVGs (`client-01.svg`–`client-08.svg` in `public/media/clients/`) must be replaced with real client logos (white or monochrome SVG or PNG), and you must have each client's permission before displaying their logo. To add or replace a logo, place the file in `public/media/clients/` and update its `logo` path (e.g. `/media/clients/your-logo.svg`) in `content/clients.json`.
- `content/work/`: Project data JSON files for reels, podcasts, education, and short video cuts.
- `public/`: Unbundled static assets served directly at root path (`/favicon.svg`, `/media/`, `/models/`).

## Wordmark Generation Tooling

The offline wordmark builder extracts font contours and aligns brush polylines:

```bash
npm run wordmark
# or with a custom word:
npm run wordmark -- --word NEWWORD
```

- Input: `src/features/intro/config/brushes.json` and `src/assets/fonts/BlackOpsOne-Regular.ttf`.
- Output: `src/features/intro/data/noesis.wordmark.json`.

## Configuration & Tunables (`src/features/intro/config/intro.config.ts`)

- `DRAW_SPEED`: Reveal speed in font units per second (`8000`).
- `PEN_MOVE_SPEED`: Travel speed between strokes (`20000`).
- `PEN_MOVE_MIN` / `PEN_MOVE_MAX`: Clamped duration range for pen travel (`0.15s` - `0.35s`).
- `CURSOR_FADE_IN` / `CURSOR_HOLD`: Initial cursor entry timings (`0.3s`, `0.25s`).
- `HOLD_AFTER_WRITING`: Pause after completing the word before transition begins (`0.7s`).
- `PEN_DOWN_SCALE`: Cursor scale during active drawing (`0.92`).
- `SPEED_JITTER`: Hand-drawn speed variation per stroke (`±8%`).
- `ARROW_PX_DESKTOP` / `ARROW_PX_MOBILE`: Rendered cursor height in screen pixels (`40px` / `30px`).
- `MOBILE_BREAKPOINT`: Viewport width breakpoint (`600px`).
- `MAX_INTRO_SECONDS`: Watchdog safety limit (`15s`).
- `SESSION_KEY`: SessionStorage flag (`noesis:introSeen`).
- `ZOOM_END_SCALE`: Target exponential zoom factor (`80`).
- `ZOOM_DURATION`: Duration of the viewBox zoom (`1.3s`).
- `ZOOM_EASE`: GSAP ease for zoom (`power2.in`).
- `WHITEOUT_START` / `WHITEOUT_END`: Normalized progress window for whiteout reveal (`0.7` to `0.95`).
- `HOME_REVEAL_DURATION`: Fade-in duration for the site logo (`0.5s`).
- `LOGO_REVEAL_Y`: Initial Y offset for the site logo entrance (`-8px`).

## Dev & Testing Modes (Home Intro Only)

- `?transition`: Skips writing animation and immediately tests the hold + zoom-through + whiteout reveal.
- Press **T**: Instantly replays the transition only.
- `?debug`: Renders brush centerlines in red with dots at starting points.
- `?only=0`: Animates only the strokes of glyph index 0 ("N") and skips the transition.
- `?only=0,1`: Animates only glyphs 0 and 1 ("N" and "O").
- `?replay`: Ignores `sessionStorage` and replays intro on load.
- Press **R**: Replays the entire intro animation at any time.
- Press **Escape**, **Space**, or click/tap: Instantly skips to the white home page.
- Honors `prefers-reduced-motion: reduce` by jumping directly to the home page.
